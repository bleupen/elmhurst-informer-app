import { useDeferredValue, useMemo } from 'react';
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceLine } from 'recharts';
import { useAppState } from '../App.jsx';
import { runForecast, SCENARIO_FIELDS } from '../../shared/forecast.js';
import { ChartTip, ErrorBox, Figure, FiguresSkeleton, PanelSkeleton, SortTable, Trend, axisProps } from '../components/ui.jsx';
import { money, num, pct, signedPct } from '../lib/format.js';
import { palette } from '../lib/theme.js';

const GROUPS = [
    { title: 'Market', keys: ['shareDrift', 'admitRate', 'pellShare'] },
    { title: 'Conversion', keys: ['depositRatePell', 'depositRateNonPell', 'meltPell', 'meltNonPell'] },
    { title: 'Price', keys: ['tuitionIncrease', 'discountPell', 'discountNonPell', 'discountDrift'] },
    { title: 'Transfers', keys: ['transferChange'] }
];

// One-unit nudges for the sensitivity panel: the direction that helps revenue.
const LEVERS = [
    { key: 'meltPell', delta: -0.01, label: 'Pell melt down 1 pt' },
    { key: 'meltNonPell', delta: -0.01, label: 'Non-Pell melt down 1 pt' },
    { key: 'depositRatePell', delta: 0.01, label: 'Pell deposit rate up 1 pt' },
    { key: 'depositRateNonPell', delta: 0.01, label: 'Non-Pell deposit rate up 1 pt' },
    { key: 'discountNonPell', delta: -0.01, label: 'Non-Pell discount down 1 pt' },
    { key: 'discountPell', delta: -0.01, label: 'Pell discount down 1 pt' },
    { key: 'shareDrift', delta: 0.01, label: 'Market share +1% a year' },
    { key: 'tuitionIncrease', delta: 0.005, label: 'Sticker increase +0.5 pt' },
    { key: 'discountDrift', delta: -0.005, label: 'Discount creep 0.5 pt/yr slower' }
];

export default function Forecast() {
    const { baseline, baselineQuery, scenario, defaults, setScenario, resetScenario } = useAppState();
    const deferred = useDeferredValue(scenario);
    const result = useMemo(() => (baseline && deferred ? runForecast(baseline, deferred) : null), [baseline, deferred]);
    const base = useMemo(() => (baseline && defaults ? runForecast(baseline, defaults) : null), [baseline, defaults]);

    return (
        <div className="page">
            <header className="page-head">
                <div>
                    <h1>Net tuition revenue through Fall {baseline ? baseline.lastFall + 10 : '2035'}</h1>
                    <p>
                        Each entering class is sized from Illinois high school graduates, Elmhurst's admit, deposit and melt rates
                        (split Pell and non-Pell), then carried forward by retention and priced at its own discount rate.
                    </p>
                </div>
            </header>

            {baselineQuery.error ? <ErrorBox error={baselineQuery.error} /> : !result ? (
                <><FiguresSkeleton /><div className="split"><PanelSkeleton height={340} /><PanelSkeleton height={520} /></div></>
            ) : (
                <>
                    <Headline result={result} base={base} />
                    <div className="split">
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                            <RevenueChart result={result} history={baseline.history} />
                            <Sensitivity baseline={baseline} scenario={deferred} result={result} />
                        </div>
                        <Scenario scenario={scenario} defaults={defaults} setScenario={setScenario} resetScenario={resetScenario} />
                    </div>
                    <section className="section">
                        <h2>Year by year</h2>
                        <p className="lede">Fall {baseline.lastFall} is actual. Later years are the scenario above. Revenue is fall undergraduate headcount times that year's net tuition.</p>
                        <div className="panel"><YearTable result={result} /></div>
                    </section>
                </>
            )}
        </div>
    );
}

function Headline({ result, base }) {
    const s = result.summary;
    const vsBase = base ? result.summary.ntrCumulative - base.summary.ntrCumulative : 0;
    return (
        <div className="figures">
            <Figure tone="blue" label={`Net tuition, Fall ${s.endFall}`} value={money(s.ntrEnd)}
                delta={<Trend value={s.ntrChange} format={signedPct} suffix={`vs Fall ${s.baseFall}`} />} />
            <Figure label={`Cumulative, ${s.baseFall + 1}–${s.endFall}`} value={money(s.ntrCumulative)}
                delta={Math.abs(vsBase) < 5e4 ? 'Baseline scenario' : <Trend value={vsBase} format={v => `${v > 0 ? '+' : '−'}${money(Math.abs(v))}`} suffix="vs baseline" />} />
            <Figure tone="gold" label={`New first-years, Fall ${s.endFall}`} value={num(s.newFirstYearEnd)}
                delta={<Trend value={s.newFirstYearEnd / s.newFirstYearBase - 1} format={signedPct} suffix={`vs ${num(s.newFirstYearBase)}`} />} />
            <Figure tone="rasp" label="Illinois HS graduates" value={signedPct(s.hsGradsChange)}
                delta={`Class of ${s.baseFall} to ${s.endFall} (WICHE)`} />
        </div>
    );
}

function RevenueChart({ result, history }) {
    const p = palette();
    const data = [
        ...(history || []).filter(h => h.fall < result.summary.baseFall).map(h => ({
            fall: h.fall, ntrPell: h.ntrPell, ntrNonPell: h.ntr - h.ntrPell, hsGrads: h.hsGrads, actual: true
        })),
        ...result.rows.map(r => ({ fall: r.fall, ntrPell: r.ntrPell, ntrNonPell: r.ntrNonPell, hsGrads: r.hsGrads, actual: r.actual }))
    ];
    const ax = axisProps();
    return (
        <div className="panel">
            <h3>Net tuition revenue under the graduate curve</h3>
            <p className="sub">Bars: undergraduate net tuition by fall. Line: Illinois high school graduates that spring.</p>
            <div className="chart-box h-340">
                <ResponsiveContainer>
                    <ComposedChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap="18%">
                        <CartesianGrid vertical={false} stroke={p.grid} />
                        <XAxis dataKey="fall" {...ax} />
                        <YAxis yAxisId="ntr" {...ax} axisLine={false} width={56} tickFormatter={v => money(v)} />
                        <YAxis yAxisId="g" orientation="right" {...ax} axisLine={false} width={48} domain={['dataMin - 6000', 'dataMax + 2000']} tickFormatter={v => `${Math.round(v / 1000)}K`} />
                        <Tooltip content={<ChartTip formatter={(v, k) => (k === 'hsGrads' ? num(v) : money(v))} labelFormatter={l => `Fall ${l}`} />} cursor={{ fill: p.grid, opacity: 0.6 }} />
                        <ReferenceLine yAxisId="ntr" x={result.summary.baseFall} stroke={p.ink3} strokeDasharray="3 3" label={{ value: 'Forecast →', position: 'insideTopLeft', fill: p.ink3, fontSize: 12, dx: 6 }} />
                        <Bar yAxisId="ntr" dataKey="ntrNonPell" name="Non-Pell" stackId="n" fill={p.blue} isAnimationActive={false} />
                        <Bar yAxisId="ntr" dataKey="ntrPell" name="Pell" stackId="n" fill={p.gold} radius={[3, 3, 0, 0]} isAnimationActive={false} />
                        <Line yAxisId="g" dataKey="hsGrads" name="IL HS graduates" stroke={p.ink} strokeWidth={2} dot={false} strokeDasharray="5 4" isAnimationActive={false} />
                    </ComposedChart>
                </ResponsiveContainer>
            </div>
            <div className="legend">
                <span><i style={{ background: p.blue }} />Non-Pell net tuition</span>
                <span><i style={{ background: p.gold }} />Pell net tuition</span>
                <span><i className="line" style={{ background: p.ink }} />Illinois HS graduates</span>
            </div>
        </div>
    );
}

function Sensitivity({ baseline, scenario, result }) {
    const p = palette();
    const target = result.summary.baseFall + 5;
    const at = (r) => r.rows.find(x => x.fall === target)?.ntr ?? 0;
    const now = at(result);
    const rows = LEVERS.map(l => {
        const alt = runForecast(baseline, { ...scenario, [l.key]: scenario[l.key] + l.delta });
        return { ...l, impact: at(alt) - now };
    }).sort((a, b) => b.impact - a.impact);
    const max = Math.max(...rows.map(r => Math.abs(r.impact)), 1);
    return (
        <div className="panel">
            <h3>What one point is worth</h3>
            <p className="sub">Change in Fall {target} net tuition from a single nudge to each lever, holding the rest of the scenario.</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {rows.map(r => (
                    <div key={r.key} style={{ display: 'grid', gridTemplateColumns: 'minmax(150px, 210px) 1fr 64px', gap: 12, alignItems: 'center', fontSize: 13 }}>
                        <span style={{ color: 'var(--ink-2)' }}>{r.label}</span>
                        <div style={{ height: 14, background: 'var(--surface-2)', borderRadius: 4, overflow: 'hidden' }}>
                            <div style={{ width: `${(Math.abs(r.impact) / max) * 100}%`, height: '100%', background: r.key.includes('Pell') && !r.key.includes('NonPell') ? p.gold : p.blue, borderRadius: 4 }} />
                        </div>
                        <strong style={{ textAlign: 'right' }}>{r.impact >= 0 ? '+' : '−'}{money(Math.abs(r.impact))}</strong>
                    </div>
                ))}
            </div>
        </div>
    );
}

function Scenario({ scenario, defaults, setScenario, resetScenario }) {
    const changed = Object.keys(scenario).filter(k => Math.abs(scenario[k] - defaults[k]) > 1e-9);
    return (
        <div className="panel" style={{ position: 'sticky', top: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <h3>Scenario</h3>
                <button type="button" className="btn" onClick={resetScenario} disabled={!changed.length}>Reset</button>
            </div>
            <p className="sub">Starts from Fall 2025 actuals. Deposit rates are 3-year averages; discount creep and sticker increases follow the last four years. {changed.length ? `${changed.length} changed.` : ''}</p>
            <div className="controls">
                {GROUPS.map(g => (
                    <div className="control-group" key={g.title}>
                        <h4>{g.title}</h4>
                        {g.keys.map(k => {
                            const f = SCENARIO_FIELDS[k];
                            const v = scenario[k];
                            const id = `ctl-${k}`;
                            return (
                                <div className="control" key={k}>
                                    <label htmlFor={id}>{f.label}</label>
                                    <output htmlFor={id} className={changed.includes(k) ? 'changed' : ''}>{f.points ? `${(v * 100).toFixed(2)} pts` : f.signed ? signedPct(v, 1) : pct(v, 1)}</output>
                                    <input id={id} type="range" min={f.min} max={f.max} step={f.step} value={v}
                                        onChange={e => setScenario({ [k]: Number(e.target.value) })} />
                                </div>
                            );
                        })}
                    </div>
                ))}
            </div>
        </div>
    );
}

function YearTable({ result }) {
    const base = result.rows[0];
    const columns = [
        { key: 'fall', label: 'Fall', render: r => `${r.fall}${r.actual ? ' (actual)' : ''}` },
        { key: 'hsGrads', label: 'IL HS grads', render: r => num(r.hsGrads) },
        { key: 'applicants', label: 'Applicants', render: r => num(r.applicants) },
        { key: 'newFirstYear', label: 'New first-years', render: r => num(r.newFirstYear) },
        { key: 'transfers', label: 'New transfers', render: r => num(r.transfers) },
        { key: 'headcount', label: 'UG headcount', render: r => num(r.headcount) },
        { key: 'discountRate', label: 'Discount', render: r => pct(r.discountRate) },
        { key: 'ntr', label: 'Net tuition', render: r => money(r.ntr) },
        {
            key: 'chg', label: 'vs Fall ' + base.fall, value: r => r.ntr / base.ntr - 1,
            render: r => (r.actual ? '—' : signedPct(r.ntr / base.ntr - 1)),
            className: r => (r.actual ? '' : r.ntr < base.ntr ? 'neg' : 'pos')
        }
    ];
    return <SortTable columns={columns} rows={result.rows} rowKey={r => r.fall} rowClass={r => (r.actual ? '' : 'forecast')} />;
}
