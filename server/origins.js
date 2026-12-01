// GET /api/origins?fall=2025: new first-years by county of residence and Pell status.
export async function GET({ query, request }) {
    const [{ fall: lastFall }] = await query('SELECT max(fall) AS fall FROM elm_new_student_origin');
    const fall = Number(request.query.fall) || lastFall;
    const rows = await query(
        `SELECT county,
                sum(students) FILTER (WHERE fall = $1)::int AS enrolled,
                sum(students) FILTER (WHERE fall = $1 AND pell)::int AS pell,
                round(sum(students)::numeric / count(DISTINCT fall), 1)::float AS five_fall_avg
         FROM elm_new_student_origin GROUP BY county ORDER BY 2 DESC NULLS LAST`,
        [fall]
    );
    if (!rows.some(r => r.enrolled)) return { status: 404, body: { error: `No new-student data for Fall ${fall}. Available falls end at ${lastFall}.` } };
    const total = rows.reduce((a, r) => a + r.enrolled, 0);
    return {
        fall,
        total,
        counties: rows.map(r => ({
            county: r.county, enrolled: r.enrolled, pell: r.pell, nonPell: r.enrolled - r.pell,
            pellShare: Math.round((r.pell / r.enrolled) * 1000) / 1000,
            shareOfClass: Math.round((r.enrolled / total) * 1000) / 1000,
            fiveFallAverage: r.five_fall_avg
        })),
        note: 'Demo data standing in for Elmhurst admissions records.'
    };
}
