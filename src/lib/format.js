const nf0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export const num = (v) => (v == null || !Number.isFinite(v) ? '—' : nf0.format(Math.round(v)));

export const pct = (v, places = 1) => (v == null || !Number.isFinite(v) ? '—' : `${(v * 100).toFixed(places)}%`);

export const signedPct = (v, places = 1) =>
    v == null || !Number.isFinite(v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(places)}%`;

export const pts = (v, places = 1) =>
    v == null || !Number.isFinite(v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(places)} pts`;

/** $48.2M / $412K / $38,450 */
export function money(v, { compact = true } = {}) {
    if (v == null || !Number.isFinite(v)) return '—';
    const a = Math.abs(v);
    const sign = v < 0 ? '−' : '';
    if (compact && a >= 1e6) return `${sign}$${(a / 1e6).toFixed(a >= 1e8 ? 0 : 1)}M`;
    if (compact && a >= 1e4) return `${sign}$${Math.round(a / 1e3)}K`;
    return `${sign}$${nf0.format(Math.round(a))}`;
}

export const fallLabel = (y) => `Fall ${y}`;
