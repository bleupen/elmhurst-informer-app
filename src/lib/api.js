import { useQuery } from '@tanstack/react-query';

// Every App fetch goes through here: root-relative, JSON, explicit Accept so a
// missing route answers 404 instead of the SPA shell.
export async function api(path, { method = 'GET', body } = {}) {
    const res = await fetch(`/api/${path.replace(/^\/+/, '')}`, {
        method,
        headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined
    });
    if (res.status === 401) window.dispatchEvent(new Event('app:signed-out'));
    if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw Object.assign(new Error(err?.error || err?.message || `Request failed (${res.status})`), { status: res.status });
    }
    return res.json();
}

const STATIC = { staleTime: 5 * 60_000 };

export const useBaseline = () => useQuery({ queryKey: ['baseline'], queryFn: () => api('baseline'), ...STATIC });
export const useMarket = () => useQuery({ queryKey: ['market'], queryFn: () => api('market'), ...STATIC });
export const useYield = () => useQuery({ queryKey: ['yield'], queryFn: () => api('yield'), ...STATIC });
export const useMelt = () => useQuery({ queryKey: ['melt'], queryFn: () => api('melt'), ...STATIC });
export const useOrigins = (fall) => useQuery({ queryKey: ['origins', { fall }], queryFn: () => api(`origins${fall ? `?fall=${fall}` : ''}`), ...STATIC });
