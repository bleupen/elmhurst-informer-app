// Cohort-flow enrollment and net tuition revenue model.
//
// Shared by the page (instant scenario sliders, copilot tools) and the server
// (POST /api/forecast). Pure functions only: no I/O, no globals.
//
// The flow for each entering fall:
//   Illinois HS graduates (WICHE) -> applicants -> admits (split Pell / non-Pell)
//   -> deposits (deposit rate) -> enrolled at census (1 - melt)
// Each entering cohort then persists through later falls by its retention
// curve, and pays that year's sticker price less the discount rate it entered
// with (discounts are locked to the cohort, as institutional aid usually is).

export const FORECAST_YEARS = 10;

/** Scenario defaults derived from the baseline (most recent fall, or 3-yr averages). */
export function defaultScenario(baseline) {
    const b = baseline;
    return {
        admitRate: round(b.latest.admitRate, 3),
        pellShare: round(b.latest.pellShareAdmits, 3),
        depositRatePell: round(b.avg3.depositRatePell, 3),
        depositRateNonPell: round(b.avg3.depositRateNonPell, 3),
        meltPell: round(b.latest.meltPell, 3),
        meltNonPell: round(b.latest.meltNonPell, 3),
        shareDrift: 0,               // annual % change in Elmhurst's share of the applicant market
        tuitionIncrease: round(b.avgTuitionIncrease, 3),
        discountPell: round(b.latest.discountPell, 3),
        discountNonPell: round(b.latest.discountNonPell, 3),
        discountDrift: round(b.discountTrend ?? 0.01, 4),   // points a year each new cohort's discount rises
        transferChange: -0.01        // annual change in new transfers (community college pipeline)
    };
}

export const SCENARIO_FIELDS = {
    admitRate: { label: 'Admit rate', min: 0.4, max: 0.95, step: 0.005, pct: true },
    pellShare: { label: 'Pell share of admits', min: 0.2, max: 0.6, step: 0.005, pct: true },
    depositRatePell: { label: 'Deposit rate, Pell', min: 0.08, max: 0.4, step: 0.0025, pct: true },
    depositRateNonPell: { label: 'Deposit rate, non-Pell', min: 0.08, max: 0.4, step: 0.0025, pct: true },
    meltPell: { label: 'Summer melt, Pell', min: 0, max: 0.35, step: 0.0025, pct: true },
    meltNonPell: { label: 'Summer melt, non-Pell', min: 0, max: 0.35, step: 0.0025, pct: true },
    shareDrift: { label: 'Market share drift / yr', min: -0.05, max: 0.05, step: 0.0025, pct: true, signed: true },
    tuitionIncrease: { label: 'Sticker increase / yr', min: 0, max: 0.07, step: 0.0025, pct: true },
    discountPell: { label: 'Discount rate, Pell', min: 0.4, max: 0.8, step: 0.005, pct: true },
    discountNonPell: { label: 'Discount rate, non-Pell', min: 0.3, max: 0.75, step: 0.005, pct: true },
    discountDrift: { label: 'Discount creep, pts / yr', min: 0, max: 0.025, step: 0.0005, pct: true, points: true },
    transferChange: { label: 'New transfers / yr', min: -0.08, max: 0.05, step: 0.0025, pct: true, signed: true }
};

/** Clamp an arbitrary partial scenario (e.g. from the copilot) onto the defaults. */
export function normalizeScenario(baseline, partial = {}) {
    const s = { ...defaultScenario(baseline) };
    for (const [k, def] of Object.entries(SCENARIO_FIELDS)) {
        const v = Number(partial[k]);
        if (partial[k] != null && Number.isFinite(v)) s[k] = Math.min(def.max, Math.max(def.min, v));
    }
    return s;
}

/**
 * baseline: {
 *   lastFall: 2025,
 *   ilShare,                         // share of first-years from Illinois
 *   hsGrads: { [year]: n },          // WICHE IL HS graduates, class of <year>
 *   latest: { applicants, admitRate, pellShareAdmits, meltPell, meltNonPell, discountPell, discountNonPell, sticker, transfers, transferPellShare },
 *   avg3: { depositRatePell, depositRateNonPell },
 *   avgTuitionIncrease,
 *   discountTrend,                   // historical yearly rise in first-year cohort discount rates
 *   retention: { pell: [1, r2, r3, r4, r5], nonPell: [...], transfer: [1, t2, t3, t4] },
 *   cohorts: [{ fall, type: 'first-year'|'transfer', pell, enrolled, discount }]   // actual entering cohorts
 * }
 */
export function runForecast(baseline, scenarioIn) {
    const s = normalizeScenario(baseline, scenarioIn);
    const b = baseline;
    const y0 = b.lastFall;
    const g0 = b.hsGrads[y0];

    // Entering cohorts: actuals first, then the forecast ones appended year by year.
    const cohorts = b.cohorts.map(c => ({ ...c, actual: true }));
    const rows = [];

    for (let y = y0; y <= y0 + FORECAST_YEARS; y++) {
        const n = y - y0;
        const grads = b.hsGrads[y] ?? b.hsGrads[lastKey(b.hsGrads)];
        const gradsIndex = grads / g0;
        let funnel;

        if (n === 0) {
            funnel = { ...b.latestFunnel };
        } else {
            const applicants = b.latest.applicants * (b.ilShare * gradsIndex + (1 - b.ilShare)) * Math.pow(1 + s.shareDrift, n);
            const admits = applicants * s.admitRate;
            const admitsPell = admits * s.pellShare;
            const admitsNonPell = admits - admitsPell;
            const depositsPell = admitsPell * s.depositRatePell;
            const depositsNonPell = admitsNonPell * s.depositRateNonPell;
            const enrolledPell = depositsPell * (1 - s.meltPell);
            const enrolledNonPell = depositsNonPell * (1 - s.meltNonPell);
            const transfers = b.latest.transfers * Math.pow(1 + s.transferChange, n);
            funnel = { applicants, admits, admitsPell, admitsNonPell, depositsPell, depositsNonPell, enrolledPell, enrolledNonPell, transfers };
            const dP = Math.min(0.9, s.discountPell + s.discountDrift * n);
            const dN = Math.min(0.9, s.discountNonPell + s.discountDrift * n);
            cohorts.push({ fall: y, type: 'first-year', pell: true, enrolled: enrolledPell, discount: dP });
            cohorts.push({ fall: y, type: 'first-year', pell: false, enrolled: enrolledNonPell, discount: dN });
            const tp = b.latest.transferPellShare;
            cohorts.push({ fall: y, type: 'transfer', pell: true, enrolled: transfers * tp, discount: dP - 0.08 });
            cohorts.push({ fall: y, type: 'transfer', pell: false, enrolled: transfers * (1 - tp), discount: dN - 0.08 });
        }

        const sticker = b.latest.sticker * Math.pow(1 + s.tuitionIncrease, n);
        let headcount = 0, headPell = 0, ntr = 0, ntrPell = 0, gross = 0;
        for (const c of cohorts) {
            const k = y - c.fall;
            if (k < 0) continue;
            const curve = c.type === 'transfer' ? b.retention.transfer : (c.pell ? b.retention.pell : b.retention.nonPell);
            const r = curve[k];
            if (!r) continue;
            const students = c.enrolled * r;
            const net = students * sticker * (1 - c.discount);
            headcount += students;
            gross += students * sticker;
            ntr += net;
            if (c.pell) { headPell += students; ntrPell += net; }
        }

        rows.push({
            fall: y,
            actual: n === 0,
            hsGrads: grads,
            gradsIndex,
            ...funnel,
            newFirstYear: funnel.enrolledPell + funnel.enrolledNonPell,
            yieldPell: funnel.admitsPell ? funnel.enrolledPell / funnel.admitsPell : null,
            yieldNonPell: funnel.admitsNonPell ? funnel.enrolledNonPell / funnel.admitsNonPell : null,
            headcount,
            headPell,
            sticker,
            gross,
            ntr,
            ntrPell,
            ntrNonPell: ntr - ntrPell,
            discountRate: gross ? 1 - ntr / gross : null,
            netPerStudent: headcount ? ntr / headcount : null
        });
    }

    const first = rows[0], last = rows[rows.length - 1];
    const peak = rows.reduce((a, r) => (r.ntr > a.ntr ? r : a), first);
    return {
        scenario: s,
        rows,
        summary: {
            baseFall: first.fall,
            endFall: last.fall,
            ntrBase: first.ntr,
            ntrEnd: last.ntr,
            ntrChange: last.ntr / first.ntr - 1,
            ntrCumulative: rows.slice(1).reduce((a, r) => a + r.ntr, 0),
            headcountBase: first.headcount,
            headcountEnd: last.headcount,
            newFirstYearBase: first.newFirstYear,
            newFirstYearEnd: last.newFirstYear,
            peakFall: peak.fall,
            hsGradsChange: last.hsGrads / first.hsGrads - 1
        }
    };
}

/** Compact per-year table for the copilot: rounded, no internals. */
export function summarizeForecast(result, years) {
    const pick = years ? result.rows.filter(r => years.includes(r.fall)) : result.rows;
    return {
        scenario: Object.fromEntries(Object.entries(result.scenario).map(([k, v]) => [k, round(v, 4)])),
        summary: {
            ...result.summary,
            ntrBase: Math.round(result.summary.ntrBase),
            ntrEnd: Math.round(result.summary.ntrEnd),
            ntrCumulative: Math.round(result.summary.ntrCumulative),
            ntrChange: round(result.summary.ntrChange, 4),
            hsGradsChange: round(result.summary.hsGradsChange, 4),
            headcountBase: Math.round(result.summary.headcountBase),
            headcountEnd: Math.round(result.summary.headcountEnd),
            newFirstYearBase: Math.round(result.summary.newFirstYearBase),
            newFirstYearEnd: Math.round(result.summary.newFirstYearEnd)
        },
        years: pick.map(r => ({
            fall: r.fall,
            actual: r.actual,
            ilHsGrads: Math.round(r.hsGrads),
            applicants: Math.round(r.applicants),
            admits: Math.round(r.admits),
            newFirstYear: Math.round(r.newFirstYear),
            newFirstYearPell: Math.round(r.enrolledPell),
            newTransfers: Math.round(r.transfers),
            undergradHeadcount: Math.round(r.headcount),
            sticker: Math.round(r.sticker),
            discountRate: round(r.discountRate, 4),
            netTuitionRevenue: Math.round(r.ntr),
            netTuitionPell: Math.round(r.ntrPell)
        }))
    };
}

export function round(v, places = 0) {
    if (v == null || !Number.isFinite(v)) return v;
    const f = Math.pow(10, places);
    return Math.round(v * f) / f;
}

function lastKey(obj) {
    return Math.max(...Object.keys(obj).map(Number));
}
