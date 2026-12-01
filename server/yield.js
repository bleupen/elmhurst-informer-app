import { loadSources } from '../shared/baseline.js';

// GET /api/yield: first-year funnel by fall and Pell status, plus the FAFSA timeline.
export async function GET({ query }) {
    const [rows, fafsa, profile, sources] = await Promise.all([
        query('SELECT * FROM elm_ftfy_funnel ORDER BY fall'),
        query('SELECT cycle, entering_fall AS fall, launched, note, disrupted FROM fafsa_cycle ORDER BY entering_fall'),
        query('SELECT fall, applicants, admits, new_ft_freshmen FROM elm_fall_profile ORDER BY fall'),
        loadSources(query, ['fafsa', 'elmhurst'])
    ]);
    const falls = [...new Set(rows.map(r => r.fall))];
    const pick = (r) => ({ admits: r.admits, deposits: r.deposits, enrolled: r.enrolled });
    return {
        terms: falls.map(fall => ({
            fall,
            pell: pick(rows.find(r => r.fall === fall && r.pell)),
            nonPell: pick(rows.find(r => r.fall === fall && !r.pell))
        })),
        published: profile,
        fafsa,
        sources
    };
}
