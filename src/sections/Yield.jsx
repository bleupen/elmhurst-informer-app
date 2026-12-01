import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useYield } from '../lib/api.js';
import { ChartTip, ErrorBox, Figure, FiguresSkeleton, PanelSkeleton, SortTable, axisProps } from '../components/ui.jsx';
import { num, pct, pts } from '../lib/format.js';
import { palette } from '../lib/theme.js';
import { Sources } from './Market.jsx';

export default function Yield() {
    const { data, error } = useYield();
    return (
        <div className="page">
            <header className="page-head">
                <div>
                    <h1>Yield, Pell and non-Pell</h1>
                    <p>Yield here is admitted first-years who enrolled at census. It splits into two parts: how many admits deposited, and how many depositors actually showed up.</p>
                </div>
            </header>
            {error ? <ErrorBox error={error} /> : !data ? (
                <><FiguresSkeleton /><PanelSkeleton height={300} /></>
            ) : <YieldBody y={data} />}
        </div>
    );
}

const rate = (a, b) => (b ? a / b : null);

function Published({ rows }) {
    if (!rows?.length) return null;
    const a = rows[0], b = rows[rows.length - 1];
    return (
        <div className="callout blue">
            Published overall yield went from <strong>{pct(a.new_ft_freshmen / a.admits)}</strong> (Fall {a.fall}) to <strong>{pct(b.new_ft_freshmen / b.admits)}</strong> (Fall {b.fall})
            while applications grew from {num(a.applicants)} to {num(b.applicants)}. Most of that long slide is a bigger admit pool. The Pell split isolates the recent drop.
        </div>
    );
}

function YieldBody({ y }) {
    const p = palette();
    const ax = axisProps();
    const rows = y.terms.map(t => ({
        fall: t.fall,
        yieldPell: rate(t.pell.enrolled, t.pell.admits),
        yieldNonPell: rate(t.nonPell.enrolled, t.nonPell.admits),
        depPell: rate(t.pell.deposits, t.pell.admits),
        depNonPell: rate(t.nonPell.deposits, t.nonPell.admits),
        showPell: rate(t.pell.enrolled, t.pell.deposits),
        showNonPell: rate(t.nonPell.enrolled, t.nonPell.deposits),
        admitsPell: t.pell.admits,
        admitsNonPell: t.nonPell.admits
    }));
    const first = rows[0], last = rows[rows.length - 1];
    const trough = rows.reduce((a, r) => (r.yieldPell < a.yieldPell ? r : a), first);
    // Reference: the last fall before the 2024–25 FAFSA change (application volume had already stabilised).
    const ref = rows.find(r => r.fall === 2023) || first;
    const priorPell = ref.yieldPell, priorNon = ref.yieldNonPell;
    const dropPell = trough.yieldPell - priorPell;
    const dropNon = rows.find(r => r.fall === trough.fall).yieldNonPell - priorNon;
    const share = Math.abs(dropPell) / (Math.abs(dropPell) + Math.abs(dropNon) || 1);

    // How much of the Pell decline came from deposits vs. show rate (log decomposition).
    const before = ref;
    const lnTotal = Math.log(trough.yieldPell / before.yieldPell);
    const depPart = lnTotal ? Math.log(trough.depPell / before.depPell) / lnTotal : 0;

    return (
        <>
            <div className="figures">
                <Figure tone="gold" label={`Pell yield, Fall ${last.fall}`} value={pct(last.yieldPell)} delta={`${pts(last.yieldPell - priorPell)} vs Fall ${ref.fall}`} />
                <Figure tone="blue" label={`Non-Pell yield, Fall ${last.fall}`} value={pct(last.yieldNonPell)} delta={`${pts(last.yieldNonPell - priorNon)} vs Fall ${ref.fall}`} />
                <Figure tone="rasp" label="Gap, non-Pell minus Pell" value={pts(last.yieldNonPell - last.yieldPell).replace('+', '')} delta={`${pts(first.yieldNonPell - first.yieldPell).replace('+', '')} in Fall ${first.fall}`} />
                <Figure label={`Pell trough`} value={`Fall ${trough.fall}`} delta={`${pct(trough.yieldPell)} yield`} />
            </div>

            <div className="split">
                <div className="panel">
                    <h3>First-year yield by Pell status</h3>
                    <p className="sub">Dotted markers show the FAFSA cycle each fall's entering class applied with; red is the delayed 2024–25 form.</p>
                    <div className="chart-box h-300">
                        <ResponsiveContainer>
                            <LineChart data={rows} margin={{ top: 20, right: 28, bottom: 0, left: 0 }}>
                                <CartesianGrid vertical={false} stroke={p.grid} />
                                <XAxis dataKey="fall" {...ax} padding={{ left: 16, right: 16 }} />
                                <YAxis {...ax} axisLine={false} width={44} tickFormatter={v => pct(v, 0)} domain={['dataMin - 0.02', 'dataMax + 0.02']} />
                                {y.fafsa.map(f => (
                                    <ReferenceLine key={f.cycle} x={f.fall} stroke={f.disrupted ? p.rasp : p.ink3} strokeDasharray="2 4"
                                        label={{ value: f.cycle, position: 'top', fill: f.disrupted ? p.rasp : p.ink3, fontSize: 11 }} />
                                ))}
                                <Tooltip content={<ChartTip formatter={v => pct(v)} labelFormatter={l => `Fall ${l}`} />} />
                                <Line dataKey="yieldNonPell" name="Non-Pell" stroke={p.blue} strokeWidth={2.5} dot={{ r: 4, fill: p.blue }} isAnimationActive={false} />
                                <Line dataKey="yieldPell" name="Pell" stroke={p.gold} strokeWidth={2.5} dot={{ r: 4, fill: p.gold }} isAnimationActive={false} />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="legend">
                        <span><i className="line" style={{ background: p.blue }} />Non-Pell</span>
                        <span><i className="line" style={{ background: p.gold }} />Pell</span>
                    </div>
                </div>

                <div className="panel">
                    <h3>Reading the trough</h3>
                    <p className="sub">Computed from the funnel, Fall {ref.fall} to Fall {trough.fall}.</p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 14 }}>
                        <div className={`callout ${share > 0.65 ? '' : 'blue'}`}>
                            Pell yield moved <strong>{pts(dropPell)}</strong> while non-Pell moved <strong>{pts(dropNon)}</strong>.{' '}
                            {share > 0.65
                                ? 'The decline is concentrated in Pell-eligible students, which fits an aid-timing or affordability cause more than a brand or competitive one.'
                                : 'Both groups fell, which points to something broader than aid timing.'}
                        </div>
                        <div className="callout rasp">
                            About <strong>{pct(Math.max(0, Math.min(1, depPart)), 0)}</strong> of the Pell decline since Fall {before.fall} came from fewer deposits
                            and <strong>{pct(Math.max(0, Math.min(1, 1 - depPart)), 0)}</strong> from depositors who didn't enroll (melt). See Deposits &amp; melt.
                        </div>
                        <Published rows={y.published} />
                        <div>
                            {y.fafsa.map(f => (
                                <p key={f.cycle} style={{ color: 'var(--ink-2)', fontSize: 13, marginTop: 8 }}>
                                    <strong style={{ color: 'var(--ink)' }}>{f.cycle} FAFSA</strong> (Fall {f.fall} entrants): {f.note}
                                </p>
                            ))}
                        </div>
                    </div>
                    <Sources list={y.sources} />
                </div>
            </div>

            <section className="section">
                <h2>The funnel behind it</h2>
                <p className="lede">Deposit rate is deposits over admits. Show rate is census enrollment over deposits. Yield is the two multiplied.</p>
                <div className="panel">
                    <SortTable
                        rowKey={r => r.fall}
                        rows={rows}
                        columns={[
                            { key: 'fall', label: 'Fall' },
                            { key: 'admitsPell', label: 'Pell admits', render: r => num(r.admitsPell) },
                            { key: 'depPell', label: 'Pell deposit', render: r => pct(r.depPell) },
                            { key: 'showPell', label: 'Pell show', render: r => pct(r.showPell) },
                            { key: 'yieldPell', label: 'Pell yield', render: r => pct(r.yieldPell) },
                            { key: 'admitsNonPell', label: 'Non-Pell admits', render: r => num(r.admitsNonPell) },
                            { key: 'depNonPell', label: 'Non-Pell deposit', render: r => pct(r.depNonPell) },
                            { key: 'showNonPell', label: 'Non-Pell show', render: r => pct(r.showNonPell) },
                            { key: 'yieldNonPell', label: 'Non-Pell yield', render: r => pct(r.yieldNonPell) }
                        ]}
                    />
                </div>
            </section>
        </>
    );
}

