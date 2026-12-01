import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useBaseline } from './lib/api.js';
import { defaultScenario, normalizeScenario } from '../shared/forecast.js';
import { IconAsk, IconForecast, IconMarket, IconMelt, IconYield } from './components/icons.jsx';
import Forecast from './sections/Forecast.jsx';
import Market from './sections/Market.jsx';
import Yield from './sections/Yield.jsx';
import Melt from './sections/Melt.jsx';

const Copilot = lazy(() => import('./copilot/Copilot.jsx'));

export const SECTIONS = [
    { id: 'forecast', label: 'Forecast', Icon: IconForecast, Page: Forecast },
    { id: 'market', label: 'Market', Icon: IconMarket, Page: Market },
    { id: 'yield', label: 'Yield', Icon: IconYield, Page: Yield },
    { id: 'melt', label: 'Deposits & melt', short: 'Melt', Icon: IconMelt, Page: Melt }
];

const AppState = createContext(null);
export const useAppState = () => useContext(AppState);

export default function App() {
    const [section, setSection] = useState(() => {
        const h = location.hash.slice(1);
        return SECTIONS.some(s => s.id === h) ? h : 'forecast';
    });
    const [copilotOpen, setCopilotOpen] = useState(() => matchMedia('(min-width: 1100px)').matches);
    const baseline = useBaseline();
    const [scenarioOverrides, setScenarioOverrides] = useState({});

    const scenario = useMemo(
        () => (baseline.data ? normalizeScenario(baseline.data, scenarioOverrides) : null),
        [baseline.data, scenarioOverrides]
    );
    const defaults = useMemo(() => (baseline.data ? defaultScenario(baseline.data) : null), [baseline.data]);

    const go = useCallback((id) => {
        setSection(id);
        history.replaceState(null, '', `#${id}`);
        document.querySelector('.main')?.scrollTo({ top: 0 });
    }, []);

    useEffect(() => {
        if (baseline.data || baseline.error) requestAnimationFrame(() => { window.informerReady = true; });
    }, [baseline.data, baseline.error]);

    const state = {
        section, go,
        baseline: baseline.data, baselineQuery: baseline,
        scenario, defaults,
        setScenario: (patch) => setScenarioOverrides(o => ({ ...o, ...patch })),
        resetScenario: () => setScenarioOverrides({}),
        copilotOpen, setCopilotOpen
    };

    const Page = SECTIONS.find(s => s.id === section).Page;

    return (
        <AppState.Provider value={state}>
            <div className={`shell ${copilotOpen ? 'with-copilot' : ''}`}>
                <aside className="rail">
                    <div className="brand">
                        <img src="favicon.svg" alt="" width="36" height="36" />
                        <div>
                            <div className="brand-name">Enrollment Forecaster</div>
                            <div className="brand-sub">Elmhurst University</div>
                        </div>
                    </div>
                    <nav className="nav" aria-label="Sections">
                        {SECTIONS.map(({ id, label, Icon }) => (
                            <button key={id} type="button" aria-current={section === id ? 'page' : undefined} onClick={() => go(id)} title={label}>
                                <Icon /><span>{label}</span>
                            </button>
                        ))}
                    </nav>
                    <div className="rail-foot">
                        {!copilotOpen && (
                            <button type="button" className="ask-btn" onClick={() => setCopilotOpen(true)} title="Ask the forecaster">
                                <IconAsk /><span>Ask the forecaster</span>
                            </button>
                        )}
                        <p className="demo-note">Pilot build. Illinois data and Elmhurst's published totals are real. Pell splits, deposits, melt, discounts and home counties are demo data standing in for Elmhurst's Informer datasets.</p>
                    </div>
                </aside>

                <main className="main">
                    <Page />
                </main>

                {copilotOpen && (
                    <Suspense fallback={<aside className="copilot" />}>
                        <Copilot onClose={() => setCopilotOpen(false)} />
                    </Suspense>
                )}

                <nav className="tabs" aria-label="Sections">
                    {SECTIONS.map(({ id, label, short, Icon }) => (
                        <button key={id} type="button" aria-current={section === id ? 'page' : undefined} onClick={() => go(id)}>
                            <Icon /><span>{short || label}</span>
                        </button>
                    ))}
                    <button type="button" className="ask" onClick={() => setCopilotOpen(true)}>
                        <IconAsk /><span>Ask</span>
                    </button>
                </nav>
            </div>
        </AppState.Provider>
    );
}
