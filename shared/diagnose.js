// Deposits-vs-melt diagnosis, shared by the page and the server routes.
//
// Deposits holding (within ±5%) while melt rises by 2+ points -> late-stage affordability.
// Deposits falling more than 5% -> competitive loss earlier in the cycle.
// terms: [{ fall, depositsPell, depositsNonPell, meltedPell, meltedNonPell }] ascending by fall.
export function diagnoseMelt(terms) {
    const tot = (t) => {
        const deposits = t.depositsPell + t.depositsNonPell;
        const melted = t.meltedPell + t.meltedNonPell;
        return { deposits, melted, melt: melted / deposits, meltPell: t.meltedPell / t.depositsPell, meltNonPell: t.meltedNonPell / t.depositsNonPell };
    };
    const first = tot(terms[0]);
    const last = tot(terms[terms.length - 1]);
    const span = `Fall ${terms[0].fall} to Fall ${terms[terms.length - 1].fall}`;
    const depositChange = last.deposits / first.deposits - 1;
    const meltChange = last.melt - first.melt;
    const pellMeltChange = last.meltPell - first.meltPell;
    const nonPellMeltChange = last.meltNonPell - first.meltNonPell;
    const pctTxt = (v) => `${(Math.abs(v) * 100).toFixed(1)}`;

    let verdict, headline, detail;
    if (depositChange > -0.05 && meltChange >= 0.02) {
        verdict = 'affordability';
        headline = 'Deposits are holding and melt is rising: a late-stage affordability signal.';
        detail = `${span}, deposits moved ${depositChange >= 0 ? '+' : '−'}${pctTxt(depositChange)}% while melt rose ${pctTxt(meltChange)} points. ` +
            (pellMeltChange > 1.5 * Math.max(nonPellMeltChange, 0.001)
                ? `Most of the rise is Pell students (+${pctTxt(pellMeltChange)} pts vs +${pctTxt(nonPellMeltChange)} pts non-Pell), so gap funding, earlier aid packaging and summer outreach to Pell depositors are the cheapest fixes.`
                : 'The rise is spread across Pell and non-Pell students.');
    } else if (depositChange <= -0.05) {
        verdict = 'competitive';
        headline = 'Deposits are falling: Elmhurst is losing students before they commit.';
        detail = `${span}, deposits fell ${pctTxt(depositChange)}% and melt moved ${meltChange >= 0 ? '+' : '−'}${pctTxt(meltChange)} points. Look at admit-to-deposit conversion and which competitors admits chose.`;
    } else {
        verdict = 'stable';
        headline = 'Deposits and melt are both steady.';
        detail = `${span}, deposits moved ${pctTxt(depositChange)}% and melt ${pctTxt(meltChange)} points.`;
    }
    return { verdict, headline, detail, depositChange, meltChange, pellMeltChange, nonPellMeltChange };
}
