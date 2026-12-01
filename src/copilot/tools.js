import { api } from '../lib/api.js';
import { runForecast, summarizeForecast, SCENARIO_FIELDS } from '../../shared/forecast.js';
import { diagnoseMelt } from '../../shared/diagnose.js';

const scenarioProps = Object.fromEntries(
    Object.entries(SCENARIO_FIELDS).map(([k, f]) => [k, { type: 'number', description: `${f.label} as a decimal fraction (e.g. 0.12 for 12%). Range ${f.min} to ${f.max}.` }])
);

export const CLIENT_TOOLS = {
    run_forecast: {
        description:
            'Run the enrollment and net tuition revenue forecast (10 falls past the latest actual fall). Pass only the scenario levers you want to change; ' +
            'everything else stays at the scenario currently on screen. Returns the scenario used, a summary, and a per-fall table. ' +
            'Set apply=true only when the user asks to see or set the scenario on screen.',
        inputSchema: {
            type: 'object',
            properties: {
                scenario: { type: 'object', properties: scenarioProps, additionalProperties: false, description: 'Levers to change. Omit for the current on-screen scenario.' },
                fromBaseline: { type: 'boolean', description: 'Start from the default baseline scenario instead of what is on screen.' },
                years: { type: 'array', items: { type: 'integer' }, description: 'Only return these falls in the table (e.g. [2026, 2030, 2035]).' },
                apply: { type: 'boolean', description: 'Also move the on-screen scenario sliders to this scenario and open the Forecast page.' }
            },
            additionalProperties: false
        }
    },
    get_market_outlook: {
        description:
            'Illinois high school graduate counts, actual and WICHE-projected by year, plus current ISBE public enrollment by grade statewide and by county, ' +
            "and Elmhurst's new first-years from each county in the latest fall. Public data except the Elmhurst counts.",
        inputSchema: { type: 'object', properties: {}, additionalProperties: false }
    },
    get_yield_by_pell: {
        description:
            'First-year funnel by fall and Pell status: admits, deposits, census enrollment, with deposit rate, show rate and yield. Also the FAFSA cycle timeline (which entering fall each FAFSA cycle affected).',
        inputSchema: { type: 'object', properties: {}, additionalProperties: false }
    },
    get_deposits_and_melt: {
        description:
            'Deposits and summer melt for the last five falls, by Pell status, with when melted students withdrew (May–June, July, August, census no-show), the first-year net tuition lost, and a computed diagnosis (affordability vs competitive loss).',
        inputSchema: { type: 'object', properties: {}, additionalProperties: false }
    },
    get_new_student_origins: {
        description: "Elmhurst's new first-year students by county of residence and Pell status for one fall, with each county's five-fall average.",
        inputSchema: {
            type: 'object',
            properties: { fall: { type: 'integer', description: 'Entering fall, e.g. 2025. Omit for the latest.' } },
            additionalProperties: false
        }
    },
    show_section: {
        description: 'Open a page of the app for the user: forecast, market, yield, or melt (deposits & melt).',
        inputSchema: {
            type: 'object',
            properties: { section: { type: 'string', enum: ['forecast', 'market', 'yield', 'melt'] } },
            required: ['section'],
            additionalProperties: false
        }
    }
};

export const TOOL_LABELS = {
    run_forecast: 'Running the forecast',
    get_market_outlook: 'Reading Illinois graduate data',
    get_yield_by_pell: 'Reading yield by Pell status',
    get_deposits_and_melt: 'Reading deposits and melt',
    get_new_student_origins: 'Reading new-student origins',
    show_section: 'Opening the page'
};

const r3 = (v) => (v == null ? v : Math.round(v * 1000) / 1000);

/**
 * Runs a client tool. `app` is a ref-like object with the live app state:
 * { baseline, scenario, defaults, setScenario, resetScenario, go, queryClient }.
 * Returns undefined for tools that aren't ours (server tools).
 */
export async function runClientTool({ toolName, input = {} }, app) {
    const fetchQ = (key, path) => app.queryClient.fetchQuery({ queryKey: key, queryFn: () => api(path), staleTime: 5 * 60_000 });
    try {
        switch (toolName) {
            case 'run_forecast': {
                const baseline = app.baseline || await fetchQ(['baseline'], 'baseline');
                const start = input.fromBaseline ? app.defaults : app.scenario;
                const result = runForecast(baseline, { ...start, ...(input.scenario || {}) });
                if (input.apply) {
                    app.resetScenario();
                    app.setScenario(result.scenario);
                    app.go('forecast');
                }
                return { ...summarizeForecast(result, input.years), appliedToScreen: !!input.apply, units: 'Rates are fractions; money in US dollars per academic year.' };
            }
            case 'get_market_outlook': {
                const m = await fetchQ(['market'], 'market');
                return {
                    ilHighSchoolGraduates: m.hsGrads,
                    peak: m.peak,
                    statewidePublicEnrollmentByGrade: { schoolYear: `${m.gradesYear}-${String(m.gradesYear + 1).slice(2)}`, grades: m.grades },
                    counties: m.counties,
                    elmhurstLatestFall: m.lastFall,
                    sources: m.sources.map(s => `${s.label}: ${s.url}`),
                    note: 'elmhurstNew and elmhurstAvg are demo data standing in for Elmhurst Informer datasets.'
                };
            }
            case 'get_yield_by_pell': {
                const y = await fetchQ(['yield'], 'yield');
                return {
                    falls: y.terms.map(t => ({
                        fall: t.fall,
                        pell: { ...t.pell, depositRate: r3(t.pell.deposits / t.pell.admits), showRate: r3(t.pell.enrolled / t.pell.deposits), yield: r3(t.pell.enrolled / t.pell.admits) },
                        nonPell: { ...t.nonPell, depositRate: r3(t.nonPell.deposits / t.nonPell.admits), showRate: r3(t.nonPell.enrolled / t.nonPell.deposits), yield: r3(t.nonPell.enrolled / t.nonPell.admits) }
                    })),
                    fafsaTimeline: y.fafsa,
                    note: 'Elmhurst funnel figures are demo data.'
                };
            }
            case 'get_deposits_and_melt': {
                const m = await fetchQ(['melt'], 'melt');
                return { falls: m.terms, meltTiming: m.timing, diagnosis: diagnoseMelt(m.terms), note: 'Demo data.' };
            }
            case 'get_new_student_origins': {
                const fall = input.fall || undefined;
                return await fetchQ(['origins', { fall }], `origins${fall ? `?fall=${fall}` : ''}`);
            }
            case 'show_section': {
                app.go(input.section);
                return { opened: input.section };
            }
            default:
                return undefined;
        }
    } catch (e) {
        return { error: e.message || String(e) };   // as data, so the model can recover
    }
}
