import { useEffect, useState } from 'react';
import api from '../services/api';

/**
 * GET `url?query`, re-fetching whenever it changes.
 * `data` keeps showing the previous result while the next one loads (no flicker
 * between pages); `loading` is derived from the request key, never set in an effect.
 */
export function useFetch(url, query = '') {
  const key = query ? `${url}?${query}` : url;
  const [result, setResult] = useState({ key: null, data: null, error: '' });

  useEffect(() => {
    let cancelled = false;
    api.get(key)
      .then((r) => { if (!cancelled) setResult({ key, data: r.data, error: '' }); })
      .catch((err) => {
        if (!cancelled) setResult((prev) => ({ key, data: prev.data, error: err.response?.data?.message || 'Could not load data' }));
      });
    return () => { cancelled = true; };
  }, [key]);

  const current = result.key === key;
  return { data: result.data, error: current ? result.error : '', loading: !current };
}
