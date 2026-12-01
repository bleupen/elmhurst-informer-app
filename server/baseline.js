import { loadBaseline } from '../shared/baseline.js';

// GET /api/baseline: inputs for the forecast model (actual cohorts, rates, WICHE series).
export async function GET({ query }) {
    return loadBaseline(query);
}
