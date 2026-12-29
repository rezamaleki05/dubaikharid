'use client';
import { useState, useEffect } from 'react';
export function useProfit(id) {
  const [entry, set] = useState(null);
  useEffect(() => {
    const c = new AbortController();
    const load = () =>
      fetch('/api/admin/profit?id=' + encodeURIComponent(id || ''), {
        signal: c.signal,
        cache: 'no-store',
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => set({ id, data }))
        .catch(() => {});
    load();
    window.addEventListener('focus', load);
    return () => {
      c.abort();
      window.removeEventListener('focus', load);
    };
  }, [id]);
  return entry !== null && entry.id === id ? entry.data : null;
}
