const SCREENS = {
    forecast: 'the Forecast page: net tuition revenue projection, scenario sliders, lever sensitivity, and the year-by-year table',
    market: 'the Market page: Illinois HS graduate curve (WICHE), statewide grade pipeline and feeder-county table (ISBE), and where new first-years live',
    yield: 'the Yield page: first-year yield by Pell status with FAFSA cycle markers and the deposit/show-rate funnel',
    melt: 'the Deposits & melt page: deposits, melt by Pell status, when depositors withdraw, and the affordability-vs-competitive diagnosis'
};

// POST /api/copilot/context { section, scenarioChanges }: per-turn context for the copilot.
export async function POST({ request, query }) {
    const { section, scenarioChanges } = request.body || {};
    const [{ fall }] = await query('SELECT max(fall) AS fall FROM elm_fall_profile');
    const user = request.user || {};
    const blocks = [];
    blocks.push(`The user is looking at ${SCREENS[section] || SCREENS.forecast}.`);
    const changes = scenarioChanges && Object.keys(scenarioChanges).length
        ? Object.entries(scenarioChanges).map(([k, v]) => `${k}: ${v.from} -> ${v.to}`).join('; ')
        : 'none (baseline scenario)';
    blocks.push(`Scenario slider changes from baseline on screen: ${changes}.`);
    blocks.push(`Latest actual fall in the data: Fall ${fall}. Forecast runs Fall ${fall + 1} to Fall ${fall + 10}.`);
    blocks.push(`Now: ${new Date().toISOString().slice(0, 10)}${user.timezone ? ` (timezone ${user.timezone})` : ''}. The person's name is ${user.displayName || user.username || 'unknown'}.`);
    return { dynamicSystem: blocks.join('\n') };
}
