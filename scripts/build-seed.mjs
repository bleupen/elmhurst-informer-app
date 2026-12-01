// Generates migrations/002-seed.sql.
//
// PUBLIC data is copied verbatim from its source (WICHE, ISBE, Elmhurst Data Book).
// DEMO data stands in for what Elmhurst's own Informer datasets (Slate / Colleague)
// would supply: Pell splits, deposits, melt timing, county of residence, discount
// rates. It is generated so it reconciles exactly to the published totals.
//
//   node scripts/build-seed.mjs
import { writeFileSync } from 'node:fs';

// ---------- PUBLIC: WICHE Knocking at the College Door, 11th ed. (Dec 2024), Illinois ----------
// [class, public, private, projected]
const WICHE = [
    [2015, 138997, 16802, false], [2016, 137251, 15624, false], [2017, 137696, 14446, false], [2018, 138730, 13547, false],
    [2019, 136725, 12648, false], [2020, 137917, 12573, false], [2021, 132942, 12497, false], [2022, 135941, 12504, false],
    [2023, 133614, 11950, true], [2024, 130607, 11346, true], [2025, 133001, 11560, true], [2026, 128554, 10351, true],
    [2027, 125547, 9674, true], [2028, 120569, 9353, true], [2029, 118772, 9160, true], [2030, 115048, 9162, true],
    [2031, 113125, 8977, true], [2032, 113304, 8989, true], [2033, 113322, 9070, true], [2034, 115021, 8844, true],
    [2035, 110449, 8556, true], [2036, 106799, 8284, true], [2037, 102988, 8012, true], [2038, 97940, 7630, true],
    [2039, 97473, 7566, true], [2040, 94585, 7345, true], [2041, 91925, 7142, true]
];

// ---------- PUBLIC: ISBE Report Card public data sets, statewide by grade (Oct 1 counts) ----------
const ISBE_GRADES = {
    2023: { 8: 137388, 9: 149427, 10: 150263, 11: 146651, 12: 144580 },
    2024: { 8: 137233, 9: 145349, 10: 147365, 11: 144508, 12: 148909 },
    2025: { 8: 134193, 9: 143195, 10: 142753, 11: 141190, 12: 146702 }
};
const ISBE_TOTAL = { 2018: 1984519, 2019: 1957018, 2020: 1887316, 2021: 1869325, 2022: 1857790, 2023: 1851290, 2024: 1848560, 2025: 1819118 };

// County public enrollment, Oct 2025 (2026 Report Card), summed from school rows by county.
// [county, region, g9, g10, g11, g12, totalPK12_2025, totalPK12_2018]
const COUNTIES = [
    ['Cook', 'Chicago metro', 50790, 52050, 50777, 50685, 651492, 725414],
    ['DuPage', 'Chicago metro', 11046, 11205, 11369, 11760, 140168, 150756],
    ['Kane', 'Chicago metro', 8960, 8255, 8088, 8046, 104352, 114910],
    ['Will', 'Chicago metro', 7680, 7921, 7914, 8513, 99746, 108402],
    ['Lake', 'Chicago metro', 9615, 9452, 9881, 10139, 118393, 129695],
    ['McHenry', 'Chicago metro', 3551, 3520, 3529, 3696, 43964, 48082],
    ['Kendall', 'Chicago metro', 2087, 2115, 2157, 2123, 26427, 26999],
    ['DeKalb', 'Northern', 1276, 1243, 1223, 1171, 15997, 16547],
    ['Winnebago', 'Northern', 3735, 3185, 2870, 2840, 43455, 44216],
    ['Sangamon', 'Central', 2116, 1838, 1771, 1787, 25709, 28509],
    ['Champaign', 'Central', 1995, 1822, 1740, 1670, 24615, 24750],
    ['Peoria', 'Central', 2132, 1994, 1818, 1773, 26461, 27580],
    ['McLean', 'Central', 1734, 1524, 1473, 1583, 21876, 24055],
    ['Madison', 'Metro East', 2865, 2895, 2780, 2746, 36400, 39542],
    ['St. Clair', 'Metro East', 2836, 2844, 2709, 2703, 36652, 39536]
];

// ---------- PUBLIC: Elmhurst University 2025–26 Data Book (fall census, excl. ELSA) ----------
const PROFILE = [
    // fall, applicants, admits, newFtFreshmen, newFtTransfers, ugHeadcount, ftftRetention, pellShareUg, tuitionAndFees
    [2021, 3762, 2682, 530, 316, 2914, 0.76, 0.383, 39400],
    [2022, 5724, 4355, 617, 344, 3027, 0.80, 0.380, 40232],
    [2023, 6264, 4742, 607, 378, 3093, 0.76, 0.381, 41628],
    [2024, 6228, 4604, 576, 367, 3170, 0.80, 0.455, 42955],
    [2025, 6743, 5051, 542, 378, 3170, 0.80, 0.461, 44583]
];

// ---------- DEMO: the splits Informer would supply ----------
// Pell share of admits jumps in 2024 as the new SAI formula widened Pell eligibility.
const PELL_SHARE_ADMITS = { 2021: 0.42, 2022: 0.42, 2023: 0.44, 2024: 0.52, 2025: 0.53 };
// Pell share of enrolled first-years (2023 matches College Navigator: 271 of 607).
const PELL_SHARE_ENROLLED = { 2021: 0.43, 2022: 0.44, 2023: 0.4465, 2024: 0.47, 2025: 0.46 };
// Melt: deposited, then didn't enroll by census. Pell melt climbs after the FAFSA change.
const MELT = { 2021: [0.11, 0.08], 2022: [0.12, 0.08], 2023: [0.14, 0.09], 2024: [0.21, 0.10], 2025: [0.25, 0.11] };
// Institutional discount rate for each entering first-year cohort [Pell, non-Pell].
const DISCOUNT = {
    2017: [0.545, 0.495], 2018: [0.555, 0.505], 2019: [0.565, 0.515], 2020: [0.575, 0.525],
    2021: [0.58, 0.53], 2022: [0.59, 0.535], 2023: [0.60, 0.545], 2024: [0.615, 0.555], 2025: [0.625, 0.565]
};
const TRANSFER_DISCOUNT_GAP = 0.08;
const TRANSFER_PELL_SHARE = 0.45;
// Earlier entering cohorts (demo) so Fall 2021–2024 revenue history has every class year present.
const EARLY = { 2017: [560, 330], 2018: [575, 340], 2019: [590, 325], 2020: [505, 300] };
const STICKER = { 2017: 36200, 2018: 37300, 2019: 38300, 2020: 38900 };
for (const p of PROFILE) STICKER[p[0]] = p[8];

const RETENTION = {
    pell: [1, 0.74, 0.66, 0.62, 0.12],
    nonPell: [1, 0.84, 0.77, 0.73, 0.08],
    transfer: [1, 0.82, 0.45, 0.08]
};

// Melt timing: share of each fall's melted students by when they withdrew.
const STAGES = ['May–June', 'July', 'August', 'Census no-show'];
const TIMING = {
    nonPell: [0.36, 0.26, 0.24, 0.14],
    pellEarly: [0.32, 0.26, 0.28, 0.14],   // 2021–2023
    pellLate: [0.17, 0.2, 0.44, 0.19]       // 2024–2025: the bill arrives in August
};

// County of residence for new first-years: [share, pellShare]
const ORIGIN = {
    Cook: [0.40, 0.56], DuPage: [0.24, 0.33], Kane: [0.07, 0.46], Will: [0.06, 0.40], Lake: [0.05, 0.38],
    McHenry: [0.02, 0.34], Kendall: [0.015, 0.36], DeKalb: [0.01, 0.50], Winnebago: [0.01, 0.56],
    Sangamon: [0.004, 0.45], Champaign: [0.004, 0.45], Peoria: [0.004, 0.52], McLean: [0.004, 0.40],
    Madison: [0.003, 0.50], 'St. Clair': [0.003, 0.55], 'Other Illinois': [0.025, 0.47], 'Out of state': [0.08, 0.36]
};
// Slow drift by county per year from 2021 (share points).
const DRIFT = { Cook: -0.006, DuPage: 0.001, Will: 0.003, Kendall: 0.0015, Kane: 0.001 };

// ---------- helpers ----------
let seed = 20251;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const rnd = Math.round;

/** Split `total` across weights with largest-remainder rounding (sums exactly). */
function apportion(total, weights) {
    const sum = weights.reduce((a, b) => a + b, 0);
    const raw = weights.map(w => (w / sum) * total);
    const out = raw.map(Math.floor);
    let left = total - out.reduce((a, b) => a + b, 0);
    raw.map((r, i) => [r - Math.floor(r), i]).sort((a, b) => b[0] - a[0]).slice(0, left).forEach(([, i]) => out[i]++);
    return out;
}

const q = (v) => (v == null ? 'NULL' : typeof v === 'string' ? `'${v.replace(/'/g, "''")}'` : typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : String(v));
const insert = (table, cols, rows) =>
    `INSERT INTO ${table} (${cols.join(', ')}) VALUES\n${rows.map(r => `  (${r.map(q).join(', ')})`).join(',\n')};\n`;

// ---------- build demo funnel ----------
const funnel = [];      // fall, pell, admits, deposits, enrolled
const timing = [];
const cohorts = [];     // fall, type, pell, enrolled, discount
for (const [fall, , admits, fy, tr] of PROFILE) {
    const admitsPell = rnd(admits * PELL_SHARE_ADMITS[fall]);
    const enrPell = rnd(fy * PELL_SHARE_ENROLLED[fall]);
    const groups = [
        { pell: true, admits: admitsPell, enrolled: enrPell, melt: MELT[fall][0] },
        { pell: false, admits: admits - admitsPell, enrolled: fy - enrPell, melt: MELT[fall][1] }
    ];
    for (const g of groups) {
        const deposits = rnd(g.enrolled / (1 - g.melt));
        funnel.push([fall, g.pell, g.admits, deposits, g.enrolled]);
        const shares = g.pell ? (fall >= 2024 ? TIMING.pellLate : TIMING.pellEarly) : TIMING.nonPell;
        apportion(deposits - g.enrolled, shares).forEach((n, i) => timing.push([fall, g.pell, STAGES[i], i + 1, n]));
        cohorts.push([fall, 'first-year', g.pell, g.enrolled, DISCOUNT[fall][g.pell ? 0 : 1]]);
    }
    const trPell = rnd(tr * TRANSFER_PELL_SHARE);
    cohorts.push([fall, 'transfer', true, trPell, DISCOUNT[fall][0] - TRANSFER_DISCOUNT_GAP]);
    cohorts.push([fall, 'transfer', false, tr - trPell, DISCOUNT[fall][1] - TRANSFER_DISCOUNT_GAP]);
}
for (const [fall, [fy, tr]] of Object.entries(EARLY).map(([f, v]) => [Number(f), v])) {
    const p = rnd(fy * 0.43), tp = rnd(tr * TRANSFER_PELL_SHARE);
    cohorts.push([fall, 'first-year', true, p, DISCOUNT[fall][0]]);
    cohorts.push([fall, 'first-year', false, fy - p, DISCOUNT[fall][1]]);
    cohorts.push([fall, 'transfer', true, tp, DISCOUNT[fall][0] - TRANSFER_DISCOUNT_GAP]);
    cohorts.push([fall, 'transfer', false, tr - tp, DISCOUNT[fall][1] - TRANSFER_DISCOUNT_GAP]);
}
cohorts.sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1]) || Number(b[2]) - Number(a[2]));

// Revenue history Fall 2021–2025 from the cohorts (the same arithmetic as the model).
const ntr = [];
for (let fall = 2021; fall <= 2025; fall++) {
    let head = 0, headPell = 0, rev = 0, revPell = 0;
    for (const [cf, type, pell, n, disc] of cohorts) {
        const k = fall - cf;
        if (k < 0) continue;
        const r = (type === 'transfer' ? RETENTION.transfer : pell ? RETENTION.pell : RETENTION.nonPell)[k];
        if (!r) continue;
        const s = n * r, net = s * STICKER[fall] * (1 - disc);
        head += s; rev += net;
        if (pell) { headPell += s; revPell += net; }
    }
    ntr.push([fall, rnd(head), rnd(headPell), rnd(rev), rnd(revPell), STICKER[fall]]);
}

// County origins, reconciled to each fall's Pell / non-Pell first-years.
const origins = [];
for (const [fall] of PROFILE) {
    const n = fall - 2021;
    const names = Object.keys(ORIGIN);
    const share = names.map(c => Math.max(0.001, ORIGIN[c][0] + (DRIFT[c] || 0) * n + (rand() - 0.5) * 0.004));
    const pellN = funnel.find(f => f[0] === fall && f[1])[4];
    const nonN = funnel.find(f => f[0] === fall && !f[1])[4];
    const lift = fall >= 2024 ? 0.04 : 0;   // more students counted Pell-eligible after the SAI change
    const pw = names.map((c, i) => share[i] * Math.min(0.9, ORIGIN[c][1] + lift));
    const nw = names.map((c, i) => share[i] * (1 - Math.min(0.9, ORIGIN[c][1] + lift)));
    const p = apportion(pellN, pw), np = apportion(nonN, nw);
    names.forEach((c, i) => {
        origins.push([fall, c, true, p[i]]);
        origins.push([fall, c, false, np[i]]);
    });
}

// ---------- emit SQL ----------
const SRC = [
    ['wiche', 'WICHE, Knocking at the College Door, 11th ed. (Dec 2024)', 'https://www.wiche.edu/resources/knocking-at-the-college-door/', 'wiche'],
    ['isbe', 'ISBE Illinois Report Card public data sets, 2024–2026 (Oct 1 enrollment)', 'https://www.isbe.net/pages/illinois-state-report-card-data.aspx', 'isbe'],
    ['elmhurst_databook', 'Elmhurst University Data Book 2025–26', 'https://www.elmhurst.edu/wp-content/uploads/2026/02/DataBook2025_2026.pdf', 'elmhurst'],
    ['college_navigator', 'NCES College Navigator, Elmhurst University (144962)', 'https://nces.ed.gov/collegenavigator/?id=144962', 'elmhurst'],
    ['fafsa_2425', 'FSA: 2024–25 ISIR delivery (Mar 2024)', 'https://fsapartners.ed.gov/knowledge-center/library/electronic-announcements/2024-03-04/details-2024-25-fafsa-initial-institutional-student-information-records-isir-delivery-and-update-support-institutions-and-vendors', 'fafsa'],
    ['fafsa_2526', 'NPR: 2025–26 FAFSA launches Nov 21, 2024', 'https://www.npr.org/2024/11/21/nx-s1-5182276/fafsa-college-financial-aid-2025', 'fafsa'],
    ['fafsa_2627', 'ED: 2026–27 FAFSA launches Sep 24, 2025', 'https://www.ed.gov/about/news/press-release/us-department-of-education-announces-earliest-fafsa-form-launch-program-history', 'fafsa'],
    ['ncan', 'NCAN FAFSA tracker, class of 2024 (−11.6% through June)', 'https://www.ncan.org/news/676801/Seniors-FAFSAs-Drop-11.6-Through-June-Highlighting-Need-for-Summer-Supports.htm', 'fafsa']
];

const FAFSA = [
    ['2023–24', 2023, 'Oct 1, 2022', 'Normal launch and processing.', false],
    ['2024–25', 2024, 'Dec 30, 2023', 'Launched three months late; schools got student records (ISIRs) from mid-March 2024, then had to reprocess. Senior FAFSA completions fell 11.6% nationally through June.', true],
    ['2025–26', 2025, 'Nov 21, 2024', 'Launched close to on time. Class of 2025 completions recovered 17.5% through June 2025. The new SAI formula widened Pell eligibility from 2024–25 on.', false]
];

let sql = `-- Generated by scripts/build-seed.mjs. Do not edit by hand: change the script and add a new migration.
-- PUBLIC rows come from the cited sources; elm_* rows marked demo stand in for Elmhurst's Informer datasets.

`;
sql += insert('data_source', ['key', 'label', 'url', 'kind'], SRC);
sql += insert('il_hs_graduates', ['class_year', 'public_grads', 'private_grads', 'total_grads', 'projected'], WICHE.map(([y, a, b, p]) => [y, a, b, a + b, p]));
sql += insert('il_public_enrollment_grade', ['school_year_start', 'grade', 'students'],
    Object.entries(ISBE_GRADES).flatMap(([y, g]) => Object.entries(g).map(([k, v]) => [Number(y), k, v])));
sql += insert('il_public_enrollment_total', ['school_year_start', 'students'], Object.entries(ISBE_TOTAL).map(([y, v]) => [Number(y), v]));
sql += insert('il_county_enrollment', ['county', 'region', 'school_year_start', 'grade9', 'grade10', 'grade11', 'grade12', 'total_pk12', 'total_pk12_2018'],
    COUNTIES.map(([c, r, a, b, d, e, t, t18]) => [c, r, 2025, a, b, d, e, t, t18]));
sql += insert('elm_fall_profile', ['fall', 'applicants', 'admits', 'new_ft_freshmen', 'new_ft_transfers', 'ug_headcount', 'ftft_retention', 'pell_share_ug', 'tuition_fees'], PROFILE);
sql += insert('elm_ftfy_funnel', ['fall', 'pell', 'admits', 'deposits', 'enrolled'], funnel);
sql += insert('elm_melt_timing', ['fall', 'pell', 'stage', 'stage_order', 'melted'], timing);
sql += insert('elm_cohort', ['fall', 'student_type', 'pell', 'enrolled', 'discount_rate'], cohorts);
sql += insert('elm_retention_curve', ['curve', 'year_index', 'rate'], Object.entries(RETENTION).flatMap(([c, a]) => a.map((r, i) => [c, i, r])));
sql += insert('elm_fall_revenue', ['fall', 'ft_headcount', 'ft_headcount_pell', 'net_tuition', 'net_tuition_pell', 'tuition_fees'], ntr);
sql += insert('elm_new_student_origin', ['fall', 'county', 'pell', 'students'], origins);
sql += insert('fafsa_cycle', ['cycle', 'entering_fall', 'launched', 'note', 'disrupted'], FAFSA);

writeFileSync(new URL('../migrations/002-seed.sql', import.meta.url), sql);

// Print a sanity summary.
console.log('funnel', funnel.map(f => `${f[0]} ${f[1] ? 'P' : 'N'} adm ${f[2]} dep ${f[3]} enr ${f[4]} yield ${(f[4] / f[2] * 100).toFixed(1)} melt ${((f[3] - f[4]) / f[3] * 100).toFixed(1)}`).join('\n'));
console.log('revenue', ntr);
