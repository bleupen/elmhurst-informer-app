const base = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };

export const IconForecast = () => (
    <svg {...base}><path d="M3 20h18" /><rect x="5" y="11" width="3" height="7" rx="1" /><rect x="10.5" y="8" width="3" height="10" rx="1" /><path d="M16 18v-4M19 18v-6" strokeDasharray="2 2" /></svg>
);
export const IconMarket = () => (
    <svg {...base}><path d="M3 6c4 0 6 1 9 5s5 7 9 7" /><path d="M3 20h18" /><circle cx="3" cy="6" r="1" fill="currentColor" /></svg>
);
export const IconYield = () => (
    <svg {...base}><path d="M4 4h16l-6 8v6l-4 2v-8z" /></svg>
);
export const IconMelt = () => (
    <svg {...base}><path d="M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z" /><path d="M9.5 15a2.5 2.5 0 0 0 2.5 2.5" /></svg>
);
export const IconAsk = () => (
    <svg {...base}><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /><path d="M9 10.5h6M9 13.5h4" /></svg>
);
export const IconClose = () => (
    <svg {...base}><path d="M6 6l12 12M18 6L6 18" /></svg>
);
export const IconSend = () => (
    <svg {...base}><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);
export const IconStop = () => (
    <svg {...base}><rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor" stroke="none" /></svg>
);
export const IconNew = () => (
    <svg {...base}><path d="M12 5v14M5 12h14" /></svg>
);
