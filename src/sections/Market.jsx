import { Area, CartesianGrid, ComposedChart, Line, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useMarket } from '../lib/api.js';
import { ChartTip, ErrorBox, Figure, FiguresSkeleton, PanelSkeleton, SortTable, Seg, axisProps } from '../components/ui.jsx';
import { num, pct, signedPct } from '../lib/format.js';
import { palette } from '../lib/theme.js';
import { useState } from 'react';

export default function Market() {
    const { data, error } = useMarket();
    return (
        <div className="page">
            <header className="page-head">
                <div>
                    <h1>The Illinois graduate pipeline</h1>
                    <p>Public data on the students Elmhurst recruits from: projected high school graduates (WICHE) and current enrollment by grade and county (ISBE).</p>
                </div>
            </header>
            {error ? <ErrorBox error={error} /> : !data ? (
                <><FiguresSkeleton /><PanelSkeleton height={320} /></>
            ) : <MarketBody m={data} />}
        </div>
    );
}

function MarketBody({ m }) {
    const p = palette();
    const ax = axisProps();
    const byYear = Object.fromEntries(m.hsGrads.map(r => [r.year, r.graduates]));
    const now = byYear[m.lastFall];
    const y10 = byYear[m.lastFall + 10];
    const end = m.hsGrads[m.hsGrads.length - 1];
    const series = m.hsGrads.map(r => ({ year: r.year, actual: r.projected ? null : r.graduates, projected: r.projected || r.year === m.lastActualYear ? r.graduates : null }));

    return (
        <>
            <div className="figures">
                <Figure tone="blue" label={`Peak graduating class`} value={num(m.peak.graduates)} delta={`Class of ${m.peak.year}`} />
                <Figure label={`Class of ${m.lastFall}`} value={num(now)} delta={`${signedPct(now / m.peak.graduates - 1)} vs peak`} />
                <Figure tone="rasp" label={`Class of ${m.lastFall + 10}`} value={num(y10)} delta={`${signedPct(y10 / now - 1)} vs ${m.lastFall}`} />
                <Figure tone="gold" label={`Class of ${end.year}`} value={num(end.graduates)} delta={`${signedPct(end.graduates / m.peak.graduates - 1)} vs peak`} />
            </div>

            <div className="panel">
                <h3>Illinois high school graduates, actual and projected</h3>
                <p className="sub">Public and private graduates. The shaded span is this app's forecast window.</p>
                <div className="chart-box h-300">
                    <ResponsiveContainer>
                        <ComposedChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                            <CartesianGrid vertical={false} stroke={p.grid} />
                            <XAxis dataKey="year" {...ax} interval={4} />
                            <YAxis {...ax} axisLine={false} width={48} domain={['dataMin - 5000', 'dataMax + 3000']} tickFormatter={v => `${Math.round(v / 1000)}K`} />
                            <ReferenceArea x1={m.lastFall} x2={m.lastFall + 10} fill={p.blue} fillOpacity={0.07} />
                            <Tooltip content={<ChartTip formatter={v => num(v)} labelFormatter={l => `Class of ${l}`} />} />
                            <Area dataKey="actual" name="Actual" stroke={p.ink} strokeWidth={2.5} fill={p.ink} fillOpacity={0.06} isAnimationActive={false} connectNulls={false} />
                            <Line dataKey="projected" name="Projected" stroke={p.rasp} strokeWidth={2.5} strokeDasharray="6 4" dot={false} isAnimationActive={false} />
                        </ComposedChart>
                    </ResponsiveContainer>
                </div>
                <div className="legend">
                    <span><i className="line" style={{ background: p.ink }} />Actual</span>
                    <span><i className="line" style={{ background: p.rasp }} />WICHE projection</span>
                </div>
                <Sources list={m.sources.filter(s => s.kind === 'wiche')} />
            </div>

            <section className="section">
                <h2>Who is already in the pipeline</h2>
                <p className="lede">Today's Illinois public students by grade. Each eighth grader is a fall {m.gradesYear + 5} prospect, so the gap between grades shows the next few classes before they arrive.</p>
                <div className="grid-2">
                    <Pipeline m={m} />
                    <Origins m={m} />
                </div>
            </section>

            <section className="section">
                <h2>Feeder counties</h2>
                <p className="lede">Public enrollment from Oct 2025 next to Elmhurst's new first-years from each county. 10th vs 12th previews the class of 2028 against the class of 2026; ninth grade is left out because students who repeat it inflate the count. Reach is new Elmhurst first-years per 1,000 public twelfth graders.</p>
                <div className="panel"><CountyTable m={m} /></div>
            </section>
        </>
    );
}

function Pipeline({ m }) {
    const p = palette();
    const g12 = m.grades.find(g => g.grade === '12').students;
    const max = Math.max(...m.grades.map(g => g.students));
    return (
        <div className="panel">
            <h3>Statewide public enrollment by grade, {m.gradesYear}–{String(m.gradesYear + 1).slice(2)}</h3>
            <p className="sub">Oct 1 counts. Compared with this year's twelfth graders, the class of {m.gradesYear + 1}.</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {m.grades.map(g => {
                    const fall = m.gradesYear + 13 - Number(g.grade);
                    const d = g.students / g12 - 1;
                    return (
                        <div key={g.grade} style={{ display: 'grid', gridTemplateColumns: '96px 1fr 72px 60px', gap: 10, alignItems: 'center', fontSize: 13 }}>
                            <span style={{ color: 'var(--ink-2)' }}>Grade {g.grade}<br /><span style={{ color: 'var(--ink-3)' }}>Fall {fall}</span></span>
                            <div style={{ height: 18, background: 'var(--surface-2)', borderRadius: 4, overflow: 'hidden' }}>
                                <div style={{ width: `${(g.students / max) * 100}%`, height: '100%', background: g.grade === '12' ? p.ink3 : p.blue, borderRadius: 4 }} />
                            </div>
                            <strong style={{ textAlign: 'right' }}>{num(g.students)}</strong>
                            <span style={{ textAlign: 'right', color: g.grade === '12' ? 'var(--ink-3)' : d < 0 ? 'var(--rasp)' : 'var(--green)', fontWeight: 600 }}>
                                {g.grade === '12' ? 'base' : signedPct(d)}
                            </span>
                        </div>
                    );
                })}
            </div>
            <p className="callout" style={{ marginTop: 20 }}>
                Ninth grade runs high because students who repeat it are counted again. Eighth grade, the class of {m.gradesYear + 5}, is the cleanest look at what's coming.
            </p>
            <Sources list={m.sources.filter(s => s.kind === 'isbe')} />
        </div>
    );
}

function Origins({ m }) {
    const p = palette();
    const [mode, setMode] = useState('count');
    const rows = [...m.origins].sort((a, b) => b.enrolled - a.enrolled);
    const max = Math.max(...rows.map(r => r.enrolled));
    return (
        <div className="panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <div>
                    <h3>Where Fall {m.lastFall} first-years live</h3>
                    <p className="sub">County of residence at application, demo data.</p>
                </div>
                <Seg label="Show" value={mode} onChange={setMode} options={[{ value: 'count', label: 'Students' }, { value: 'pell', label: 'Pell share' }]} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {rows.map(r => (
                    <div key={r.county} style={{ display: 'grid', gridTemplateColumns: '112px 1fr 56px', gap: 10, alignItems: 'center', fontSize: 13 }}>
                        <span style={{ color: 'var(--ink-2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.county}</span>
                        <div style={{ height: 14, background: 'var(--surface-2)', borderRadius: 4, overflow: 'hidden', display: 'flex' }}>
                            {mode === 'count' ? (
                                <>
                                    <div style={{ width: `${(r.nonPell / max) * 100}%`, background: p.blue }} />
                                    <div style={{ width: `${(r.pell / max) * 100}%`, background: p.gold }} />
                                </>
                            ) : (
                                <div style={{ width: `${(r.pell / r.enrolled) * 100}%`, background: p.gold }} />
                            )}
                        </div>
                        <strong style={{ textAlign: 'right' }}>{mode === 'count' ? num(r.enrolled) : pct(r.pell / r.enrolled, 0)}</strong>
                    </div>
                ))}
            </div>
            <div className="legend">
                <span><i style={{ background: p.blue }} />Non-Pell</span>
                <span><i style={{ background: p.gold }} />Pell</span>
            </div>
        </div>
    );
}

function CountyTable({ m }) {
    const columns = [
        { key: 'county', label: 'County' },
        { key: 'region', label: 'Region', render: r => r.region },
        { key: 'grade12', label: 'Grade 12', render: r => num(r.grade12) },
        { key: 'grade10', label: 'Grade 10', render: r => num(r.grade10) },
        {
            key: 'pipeline', label: '10th vs 12th', value: r => r.grade10 / r.grade12 - 1,
            render: r => signedPct(r.grade10 / r.grade12 - 1), className: r => (r.grade10 < r.grade12 ? 'neg' : 'pos')
        },
        {
            key: 'k12', label: 'PK–12 since 2018', value: r => r.totalPk12 / r.totalPk12_2018 - 1,
            render: r => signedPct(r.totalPk12 / r.totalPk12_2018 - 1), className: r => (r.totalPk12 < r.totalPk12_2018 ? 'neg' : 'pos')
        },
        { key: 'elmhurstNew', label: `Elmhurst Fall ${m.lastFall}`, render: r => num(r.elmhurstNew) },
        { key: 'reach', label: 'Reach per 1,000', value: r => (r.elmhurstNew / r.grade12) * 1000, render: r => ((r.elmhurstNew / r.grade12) * 1000).toFixed(1) },
        {
            key: 'trend', label: 'vs 5-yr avg', value: r => (r.elmhurstAvg ? r.elmhurstNew / r.elmhurstAvg - 1 : null),
            render: r => (r.elmhurstAvg ? signedPct(r.elmhurstNew / r.elmhurstAvg - 1) : '—'),
            className: r => (r.elmhurstAvg && r.elmhurstNew < r.elmhurstAvg ? 'neg' : 'pos')
        }
    ];
    return (
        <>
            <SortTable columns={columns} rows={m.counties} rowKey={r => r.county} initialSort={{ key: 'elmhurstNew', dir: 'desc' }} />
            <Sources list={m.sources.filter(s => s.kind === 'isbe')} />
        </>
    );
}

export function Sources({ list }) {
    if (!list?.length) return null;
    return (
        <p className="source">
            Source: {list.map((s, i) => (
                <span key={s.url}>{i ? '; ' : ''}<a href={s.url} target="_blank" rel="noopener noreferrer">{s.label}</a></span>
            ))}
        </p>
    );
}
