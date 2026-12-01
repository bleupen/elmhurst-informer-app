import { useMemo, useState } from 'react';
import { palette } from '../lib/theme.js';

export function Figure({ label, value, delta, tone }) {
    return (
        <div className={`figure ${tone || ''}`}>
            <div className="label">{label}</div>
            <div className="value">{value}</div>
            {delta != null && <div className="delta">{delta}</div>}
        </div>
    );
}

export function Trend({ value, format, goodWhenUp = true, suffix }) {
    if (value == null || !Number.isFinite(value)) return <span>—</span>;
    const good = goodWhenUp ? value >= 0 : value <= 0;
    return (
        <span>
            <span className={good ? 'up' : 'down'}>{format(value)}</span>
            {suffix ? ` ${suffix}` : ''}
        </span>
    );
}

export function Skeleton({ height = 20, width = '100%', style }) {
    return <div className="skel" style={{ height, width, ...style }} aria-hidden="true" />;
}

export function FiguresSkeleton({ n = 4 }) {
    return (
        <div className="figures">
            {Array.from({ length: n }, (_, i) => (
                <div className="figure" key={i} style={{ borderColor: 'var(--rule)' }}>
                    <Skeleton height={16} width="60%" />
                    <Skeleton height={34} width="75%" style={{ marginTop: 6 }} />
                    <Skeleton height={14} width="50%" style={{ marginTop: 6 }} />
                </div>
            ))}
        </div>
    );
}

export function PanelSkeleton({ height = 300 }) {
    return (
        <div className="panel">
            <Skeleton height={18} width="40%" />
            <Skeleton height={14} width="60%" style={{ margin: '8px 0 16px' }} />
            <Skeleton height={height} />
        </div>
    );
}

export function ErrorBox({ error }) {
    return <div className="error-box" role="alert">Couldn't load this data: {error?.message || 'unknown error'}. Reload the page to try again.</div>;
}

export function Seg({ options, value, onChange, label }) {
    return (
        <div className="seg" role="group" aria-label={label}>
            {options.map(o => (
                <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
                    {o.label}
                </button>
            ))}
        </div>
    );
}

/**
 * Small sortable table. columns: [{ key, label, render?, value?, className? }]
 * Sorting cycles ascending -> descending -> off, by raw value.
 */
export function SortTable({ columns, rows, rowKey, rowClass, initialSort }) {
    const [sort, setSort] = useState(initialSort || null);
    const sorted = useMemo(() => {
        if (!sort) return rows;
        const col = columns.find(c => c.key === sort.key);
        const val = col?.value || (r => r[sort.key]);
        return [...rows].sort((a, b) => {
            const x = val(a), y = val(b);
            if (x == null) return 1;
            if (y == null) return -1;
            const c = typeof x === 'string' ? x.localeCompare(y) : x - y;
            return sort.dir === 'asc' ? c : -c;
        });
    }, [rows, sort, columns]);

    const cycle = (key) => setSort(s => (!s || s.key !== key ? { key, dir: 'asc' } : s.dir === 'asc' ? { key, dir: 'desc' } : null));

    return (
        <div className="table-wrap">
            <table className="data">
                <thead>
                    <tr>
                        {columns.map(c => {
                            const dir = sort?.key === c.key ? sort.dir : null;
                            return (
                                <th key={c.key} aria-sort={dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : 'none'} scope="col">
                                    <button type="button" onClick={() => cycle(c.key)}>
                                        {c.label}
                                        <span className="sort-ind" aria-hidden="true">{dir === 'asc' ? '▲' : dir === 'desc' ? '▼' : ''}</span>
                                    </button>
                                </th>
                            );
                        })}
                    </tr>
                </thead>
                <tbody>
                    {sorted.map(r => (
                        <tr key={rowKey(r)} className={rowClass?.(r)}>
                            {columns.map(c => (
                                <td key={c.key} className={typeof c.className === 'function' ? c.className(r) : c.className}>
                                    {c.render ? c.render(r) : r[c.key]}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

/** Recharts tooltip in the app's own styling. */
export function ChartTip({ active, payload, label, formatter, labelFormatter }) {
    if (!active || !payload?.length) return null;
    const p = palette();
    return (
        <div style={{ background: p.surface, border: `1px solid ${p.rule}`, borderRadius: 8, padding: '8px 10px', fontSize: 13, boxShadow: '0 4px 14px rgba(0,0,0,.08)' }}>
            <div style={{ fontWeight: 600, marginBottom: 4 }}>{labelFormatter ? labelFormatter(label) : label}</div>
            {payload.filter(e => e.value != null).map(e => (
                <div key={e.dataKey} style={{ display: 'flex', gap: 8, alignItems: 'center', color: p.ink2 }}>
                    <i style={{ width: 8, height: 8, borderRadius: 2, background: e.color || e.stroke || e.fill, display: 'inline-block' }} />
                    <span>{e.name}</span>
                    <strong style={{ marginLeft: 'auto', paddingLeft: 12, color: p.ink }}>{formatter ? formatter(e.value, e.dataKey) : e.value}</strong>
                </div>
            ))}
        </div>
    );
}

export function axisProps() {
    const p = palette();
    return { stroke: p.rule, tick: { fill: p.ink3, fontSize: 12 }, tickLine: false };
}
