import { loadBaseline } from '../shared/baseline.js';
import { runForecast, summarizeForecast } from '../shared/forecast.js';

// POST /api/forecast { scenario?, years? }: the same model the page runs, for other callers.
export async function POST({ query, request }) {
    const { scenario = {}, years } = request.body || {};
    const baseline = await loadBaseline(query);
    return summarizeForecast(runForecast(baseline, scenario), Array.isArray(years) ? years.map(Number) : undefined);
}
