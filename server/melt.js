import { diagnoseMelt } from '../shared/diagnose.js';

// GET /api/melt: deposits and melt by fall and Pell status, melt timing, and the diagnosis.
export async function GET({ query }) {
    const [funnel, timing, revenue] = await Promise.all([
        query('SELECT * FROM elm_ftfy_funnel ORDER BY fall'),
        query('SELECT fall, pell, stage, stage_order, melted FROM elm_melt_timing ORDER BY fall, stage_order'),
        query(`SELECT c.fall,
                      sum(c.enrolled * p.tuition_fees * (1 - c.discount_rate)) / sum(c.enrolled) AS first_year_net
               FROM elm_cohort c JOIN elm_fall_profile p ON p.fall = c.fall
               WHERE c.student_type = 'first-year' GROUP BY c.fall`)
    ]);
    const falls = [...new Set(funnel.map(r => r.fall))];
    const terms = falls.map(fall => {
        const p = funnel.find(r => r.fall === fall && r.pell);
        const np = funnel.find(r => r.fall === fall && !r.pell);
        return {
            fall,
            depositsPell: p.deposits, depositsNonPell: np.deposits,
            meltedPell: p.deposits - p.enrolled, meltedNonPell: np.deposits - np.enrolled,
            firstYearNet: Math.round(Number(revenue.find(r => r.fall === fall)?.first_year_net || 0))
        };
    });
    const stages = [...new Map(timing.map(t => [t.stage_order, t.stage])).entries()].sort((a, b) => a[0] - b[0]).map(([, s]) => s);
    return {
        terms,
        stages,
        timing: timing.map(t => ({ fall: t.fall, pell: t.pell, stage: t.stage, melted: t.melted })),
        diagnosis: diagnoseMelt(terms)
    };
}
