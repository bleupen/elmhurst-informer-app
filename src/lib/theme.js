// Chart colours have to be literal values: SVG presentation attributes don't resolve var().
const PALETTES = {
    light: { ink: '#18202e', ink2: '#4a5466', ink3: '#7a8496', rule: '#dde2ea', grid: '#e8ecf2', surface: '#ffffff', blue: '#2250d9', blueSoft: '#a9bdf2', gold: '#d99a00', goldSoft: '#f0d48a', rasp: '#c8325a', raspSoft: '#ecaabb', green: '#1f8a5b' },
    dark: { ink: '#e8ecf3', ink2: '#b2bac8', ink3: '#8690a2', rule: '#2c3646', grid: '#232c3a', surface: '#18202c', blue: '#6f93ff', blueSoft: '#34488a', gold: '#f0b429', goldSoft: '#6b5418', rasp: '#f06a8c', raspSoft: '#6b2b3d', green: '#4cc38a' }
};

export function currentTheme() {
    const fromQuery = new URLSearchParams(location.search).get('theme');
    return window.__INFORMER__?.theme || fromQuery || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
}

export const palette = () => PALETTES[document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'];
