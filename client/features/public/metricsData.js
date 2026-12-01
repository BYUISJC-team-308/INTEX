import { useEffect, useState } from 'react';
import { METRICS_ENDPOINT } from './config.js';

export const FALLBACK_METRICS_DATA = { asOf: null, source: null, metrics: [] };

const numberFormatter = new Intl.NumberFormat('en-US');

export function formatMetricValue(value, suffix = '') {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return `${value ?? ''}${suffix}`;
  }
  return `${numberFormatter.format(value)}${suffix}`;
}

export function useHeadlineMetrics() {
  const [data, setData] = useState(FALLBACK_METRICS_DATA);

  useEffect(() => {
    const controller = new AbortController();
    fetch(METRICS_ENDPOINT, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Metrics fetch returned ${response.status}`);
        return response.json();
      })
      .then((payload) => {
        if (payload?.status === 'published' && Array.isArray(payload.metrics)) {
          setData(payload);
        }
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          console.info('Approved impact metrics are unavailable.', error.message);
        }
      });

    return () => controller.abort();
  }, []);

  return data;
}
