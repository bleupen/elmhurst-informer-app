import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useMelt } from '../lib/api.js';
import { ChartTip, ErrorBox, Figure, FiguresSkeleton, PanelSkeleton, Seg, SortTable, axisProps } from '../components/ui.jsx';
import { money, num, pct, pts, signedPct } from '../lib/format.js';
import { palette } from '../lib/theme.js';
import { diagnoseMelt } from '../../shared/diagnose.js';

export default function Melt() {
    const { data, error } = useMelt();
    return (
        <div className="page">
            <header className="page-head">
                <div>
                    <h1>Deposits and summer melt</h1>
                    <p>
                        Deposits holding while melt rises points to a late-stage affordability problem: students chose Elmhurst, then the bill arrived.
                        Deposits falling points to losing students to competitors earlier in the cycle.
                    </p>
                </div>
            </header>
            {error ? <ErrorBox error={error} /> : !data ? (
                <><FiguresSkeleton /><PanelSkeleton height={300} /></>
            ) : <MeltBody m={data} />}
        </div>
    );
}

function MeltBody({ m }) {
    const p = palette();
    const ax = axisProps();
    const d = diagnoseMelt(m.terms);
    const rows = m.terms.map(t => {
        const deposits = t.depositsPell + t.depositsNonPell;
        const melted = t.meltedPell + t.meltedNonPell;
        return {
            ...t, deposits, melted,
            meltRate: melted / deposits,
            meltPell: t.meltedPell / t.depositsPell,
            meltNonPell: t.meltedNonPell / t.depositsNonPell,
            lostRevenue: melted * t.firstYearNet
        };
    });
    const first = rows[0], last = rows[rows.length - 1];

    return (
        <>
            <div className="figures">
                <Figure tone="blue" label={`Deposits, Fall ${last.fall}`} value={num(last.deposits)} delta={`${signedPct(d.depositChange)} vs Fall ${first.fall}`} />
                <Figure tone="rasp" label={`Melt rate, Fall ${last.fall}`} value={pct(last.meltRate)} delta={`${pts(d.meltChange)} vs Fall ${first.fall}`} />
                <Figure tone="gold" label={`Pell melt, Fall ${last.fall}`} value={pct(last.meltPell)} delta={`Non-Pell ${pct(last.meltNonPell)}`} />
                <Figure label="First-year net tuition lost to melt" value={money(last.lostRevenue)} delta={`Fall ${last.fall}, one year only`} />
            </div>

            <div className={`callout ${d.verdict === 'affordability' ? 'rasp' : d.verdict === 'competitive' ? 'blue' : ''}`} style={{ marginBottom: 16 }}>
                <strong>{d.headline}</strong> {d.detail}
            </div>

            <div className="grid-2">
                <div className="panel">
                    <h3>Deposits and melt, five falls</h3>
                    <p className="sub">Bars: confirmed first-year deposits. Line: share of depositors who didn't enroll by census.</p>
                    <div className="chart-box h-300">
                        <ResponsiveContainer>
                            <ComposedChart data={rows} margin={{ top: 8, right: 0, bottom: 0, left: 0 }} barCategoryGap="28%">
                                <CartesianGrid vertical={false} stroke={p.grid} />
                                <XAxis dataKey="fall" {...ax} />
                                <YAxis yAxisId="d" {...ax} axisLine={false} width={44} />
                                <YAxis yAxisId="m" orientation="right" {...ax} axisLine={false} width={44} tickFormatter={v => pct(v, 0)} domain={[0, 'dataMax + 0.04']} />
                                <Tooltip content={<ChartTip formatter={(v, k) => (k.startsWith('melt') ? pct(v) : num(v))} labelFormatter={l => `Fall ${l}`} />} cursor={{ fill: p.grid, opacity: 0.6 }} />
                                <Bar yAxisId="d" dataKey="depositsNonPell" name="Non-Pell deposits" stackId="d" fill={p.blueSoft} isAnimationActive={false} />
                                <Bar yAxisId="d" dataKey="depositsPell" name="Pell deposits" stackId="d" fill={p.goldSoft} radius={[3, 3, 0, 0]} isAnimationActive={false} />
                                <Line yAxisId="m" dataKey="meltPell" name="Pell melt" stroke={p.gold} strokeWidth={2.5} dot={{ r: 3, fill: p.gold }} isAnimationActive={false} />
                                <Line yAxisId="m" dataKey="meltNonPell" name="Non-Pell melt" stroke={p.blue} strokeWidth={2.5} dot={{ r: 3, fill: p.blue }} isAnimationActive={false} />
                            </ComposedChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="legend">
                        <span><i style={{ background: p.blueSoft }} />Non-Pell deposits</span>
                        <span><i style={{ background: p.goldSoft }} />Pell deposits</span>
                        <span><i className="line" style={{ background: p.blue }} />Non-Pell melt</span>
                        <span><i className="line" style={{ background: p.gold }} />Pell melt</span>
                    </div>
                </div>
                <Timing m={m} />
            </div>

            <section className="section">
                <h2>By fall</h2>
                <p className="lede">Lost net tuition is melted students times that fall's average first-year net tuition, for the first year only. Retained students would have paid for three or four more.</p>
                <div className="panel">
                    <SortTable
                        rowKey={r => r.fall}
                        rows={rows}
                        columns={[
                            { key: 'fall', label: 'Fall' },
                            { key: 'deposits', label: 'Deposits', render: r => num(r.deposits) },
                            { key: 'depositsPell', label: 'Pell deposits', render: r => num(r.depositsPell) },
                            { key: 'melted', label: 'Melted', render: r => num(r.melted) },
                            { key: 'meltRate', label: 'Melt rate', render: r => pct(r.meltRate) },
                            { key: 'meltPell', label: 'Pell melt', render: r => pct(r.meltPell) },
                            { key: 'meltNonPell', label: 'Non-Pell melt', render: r => pct(r.meltNonPell) },
                            { key: 'lostRevenue', label: 'Net tuition lost', render: r => money(r.lostRevenue) }
                        ]}
                    />
                </div>
            </section>
        </>
    );
}

function Timing({ m }) {
    const p = palette();
    const ax = axisProps();
    const falls = [...new Set(m.timing.map(t => t.fall))].sort();
    const [fall, setFall] = useState(falls[falls.length - 1]);
    const stages = m.stages;
    const data = stages.map(stage => {
        const get = (pell) => m.timing.find(t => t.fall === fall && t.stage === stage && t.pell === pell)?.melted ?? 0;
        return { stage, pell: get(true), nonPell: get(false) };
    });
    return (
        <div className="panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <div>
                    <h3>When depositors leave</h3>
                    <p className="sub">Melted students by when they withdrew their deposit.</p>
                </div>
                <Seg label="Fall" value={fall} onChange={setFall} options={falls.slice(-3).map(f => ({ value: f, label: String(f) }))} />
            </div>
            <div className="chart-box h-260">
                <ResponsiveContainer>
                    <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap="22%">
                        <CartesianGrid vertical={false} stroke={p.grid} />
                        <XAxis dataKey="stage" {...ax} />
                        <YAxis {...ax} axisLine={false} width={36} allowDecimals={false} />
                        <Tooltip content={<ChartTip formatter={v => num(v)} />} cursor={{ fill: p.grid }} />
                        <Bar dataKey="nonPell" name="Non-Pell" fill={p.blue} radius={[3, 3, 0, 0]} isAnimationActive={false} />
                        <Bar dataKey="pell" name="Pell" fill={p.gold} radius={[3, 3, 0, 0]} isAnimationActive={false} />
                    </BarChart>
                </ResponsiveContainer>
            </div>
            <div className="legend">
                <span><i style={{ background: p.blue }} />Non-Pell</span>
                <span><i style={{ background: p.gold }} />Pell</span>
            </div>
        </div>
    );
}
