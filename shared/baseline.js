// Reads the workspace and assembles the forecast model's baseline.
// Used by server routes only (needs the handler's `query`).

const n = (v) => (v == null ? null : Number(v));

export async function loadBaseline(query) {
    const [grads, profile, funnel, cohorts, curves, revenue] = await Promise.all([
        query('SELECT class_year, total_grads FROM il_hs_graduates ORDER BY class_year'),
        query('SELECT * FROM elm_fall_profile ORDER BY fall'),
        query('SELECT * FROM elm_ftfy_funnel ORDER BY fall, pell DESC'),
        query('SELECT * FROM elm_cohort ORDER BY fall'),
        query('SELECT curve, year_index, rate FROM elm_retention_curve ORDER BY curve, year_index'),
        query('SELECT r.*, g.total_grads FROM elm_fall_revenue r LEFT JOIN il_hs_graduates g ON g.class_year = r.fall ORDER BY r.fall')
    ]);

    const lastFall = Math.max(...profile.map(p => p.fall));
    const latest = profile.find(p => p.fall === lastFall);
    const f = (fall, pell) => funnel.find(r => r.fall === fall && r.pell === pell);
    const lp = f(lastFall, true), ln = f(lastFall, false);
    const recent = [lastFall - 2, lastFall - 1, lastFall];
    const avg = (fn) => recent.reduce((a, y) => a + fn(y), 0) / recent.length;

    const latestCohorts = cohorts.filter(c => c.fall === lastFall);
    const disc = (type, pell) => n(latestCohorts.find(c => c.student_type === type && c.pell === pell)?.discount_rate);
    const transfers = latestCohorts.filter(c => c.student_type === 'transfer');
    const trTotal = transfers.reduce((a, c) => a + c.enrolled, 0);

    const stickers = profile.map(p => n(p.tuition_fees));
    const increases = stickers.slice(1).map((s, i) => s / stickers[i] - 1);

    // Yearly rise in first-year discount rates over the last five entering cohorts.
    const fy = (fall, pell) => n(cohorts.find(c => c.fall === fall && c.student_type === 'first-year' && c.pell === pell)?.discount_rate);
    const span = 4;
    const discountTrend = ((fy(lastFall, true) - fy(lastFall - span, true)) + (fy(lastFall, false) - fy(lastFall - span, false))) / 2 / span;

    const retention = { pell: [], nonPell: [], transfer: [] };
    for (const r of curves) retention[r.curve][r.year_index] = n(r.rate);

    return {
        lastFall,
        ilShare: 0.9,
        hsGrads: Object.fromEntries(grads.map(g => [g.class_year, g.total_grads])),
        latest: {
            applicants: latest.applicants,
            admitRate: latest.admits / latest.applicants,
            pellShareAdmits: lp.admits / latest.admits,
            meltPell: 1 - lp.enrolled / lp.deposits,
            meltNonPell: 1 - ln.enrolled / ln.deposits,
            discountPell: disc('first-year', true),
            discountNonPell: disc('first-year', false),
            sticker: n(latest.tuition_fees),
            transfers: trTotal,
            transferPellShare: transfers.find(c => c.pell).enrolled / trTotal
        },
        latestFunnel: {
            applicants: latest.applicants,
            admits: latest.admits,
            admitsPell: lp.admits, admitsNonPell: ln.admits,
            depositsPell: lp.deposits, depositsNonPell: ln.deposits,
            enrolledPell: lp.enrolled, enrolledNonPell: ln.enrolled,
            transfers: trTotal
        },
        avg3: {
            depositRatePell: avg(y => f(y, true).deposits / f(y, true).admits),
            depositRateNonPell: avg(y => f(y, false).deposits / f(y, false).admits)
        },
        avgTuitionIncrease: increases.reduce((a, b) => a + b, 0) / increases.length,
        discountTrend,
        retention,
        cohorts: cohorts
            .filter(c => c.fall > lastFall - 5)
            .map(c => ({ fall: c.fall, type: c.student_type, pell: c.pell, enrolled: c.enrolled, discount: n(c.discount_rate) })),
        history: revenue.map(r => ({
            fall: r.fall, headcount: r.ft_headcount, headPell: r.ft_headcount_pell,
            ntr: n(r.net_tuition), ntrPell: n(r.net_tuition_pell), sticker: n(r.tuition_fees), hsGrads: r.total_grads
        })),
        profile: profile.map(p => ({
            fall: p.fall, applicants: p.applicants, admits: p.admits, newFreshmen: p.new_ft_freshmen, newTransfers: p.new_ft_transfers,
            ugHeadcount: p.ug_headcount, retention: n(p.ftft_retention), pellShareUg: n(p.pell_share_ug), tuitionFees: n(p.tuition_fees)
        }))
    };
}

export async function loadSources(query, kinds) {
    const rows = await query('SELECT key, label, url, kind FROM data_source WHERE kind = ANY($1) ORDER BY key', [kinds]);
    return rows;
}
