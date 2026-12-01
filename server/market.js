import { loadSources } from '../shared/baseline.js';

// GET /api/market: Illinois HS graduates (WICHE), ISBE enrollment by grade and county,
// and Elmhurst's new first-years by county.
export async function GET({ query }) {
    const [grads, grades, counties, origins, lastRow, sources] = await Promise.all([
        query('SELECT class_year AS year, total_grads AS graduates, projected FROM il_hs_graduates ORDER BY class_year'),
        query(`SELECT school_year_start, grade, students FROM il_public_enrollment_grade
               WHERE school_year_start = (SELECT max(school_year_start) FROM il_public_enrollment_grade) AND grade IN ('8','9','10','11','12')
               ORDER BY grade::int DESC`),
        query('SELECT * FROM il_county_enrollment WHERE school_year_start = (SELECT max(school_year_start) FROM il_county_enrollment)'),
        query(`SELECT fall, county, sum(students)::int AS enrolled, sum(students) FILTER (WHERE pell)::int AS pell
               FROM elm_new_student_origin GROUP BY fall, county`),
        query('SELECT max(fall) AS fall FROM elm_fall_profile'),
        loadSources(query, ['wiche', 'isbe'])
    ]);
    const lastFall = lastRow[0].fall;
    const latest = origins.filter(o => o.fall === lastFall);
    const avgOf = (county) => {
        const rows = origins.filter(o => o.county === county);
        return rows.reduce((a, r) => a + r.enrolled, 0) / rows.length;
    };
    const peak = grads.reduce((a, g) => (g.graduates > a.graduates ? g : a), grads[0]);

    return {
        lastFall,
        lastActualYear: Math.max(...grads.filter(g => !g.projected).map(g => g.year)),
        hsGrads: grads,
        peak: { year: peak.year, graduates: peak.graduates },
        gradesYear: grades[0]?.school_year_start,
        grades: grades.map(g => ({ grade: g.grade, students: g.students })),
        counties: counties.map(c => {
            const o = latest.find(x => x.county === c.county);
            return {
                county: c.county, region: c.region,
                grade9: c.grade9, grade10: c.grade10, grade11: c.grade11, grade12: c.grade12,
                totalPk12: c.total_pk12, totalPk12_2018: c.total_pk12_2018,
                elmhurstNew: o?.enrolled ?? 0, elmhurstPell: o?.pell ?? 0,
                elmhurstAvg: Math.round(avgOf(c.county) * 10) / 10
            };
        }),
        origins: latest.map(o => ({ county: o.county, enrolled: o.enrolled, pell: o.pell, nonPell: o.enrolled - o.pell })),
        sources
    };
}
