import { useEffect, useState } from 'react';
import { METRICS_ENDPOINT } from './config.js';

/**
 * Prerendered baseline values mirror /data/metrics.json so metrics are readable
 * immediately on first paint and remain accurate if fetch() fails (offline or slow 3G).
 * DB-HOOK: When /api/metrics/headline goes live, this fallback remains safe as
 * an explicit offline/error baseline only if approved by the team; otherwise swap
 * to an explicit unavailable state.
 */
export const FALLBACK_METRICS_DATA = {
  asOf: 'November 2026',
  source: 'SR&C program data',
  metrics: [
    {
      key: 'wash_stations',
      value: 105,
      suffix: '',
      title: 'WASH stations built',
      label: 'water, toilets, showers and sinks for 450+ people',
    },
    {
      key: 'children_in_school',
      value: 977,
      suffix: '',
      title: 'Children kept in school',
      label: 'through school fees',
    },
    {
      key: 'local_employees',
      value: 110,
      suffix: '',
      title: 'Local employees',
      label: 'all members of the Church',
    },
    {
      key: 'widows_food_support',
      value: 65,
      suffix: '',
      title: 'Widows & single mothers',
      label: 'receiving regular food support',
    },
    {
      key: 'microloans',
      value: 600,
      suffix: '+',
      title: 'Microloans provided',
      label: 'to start small businesses',
    },
  ],
  supplementary: {
    people_with_water: { value: 450, suffix: '+' },
  },
};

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

    // DB-HOOK: Fetches /data/metrics.json now; swap METRICS_ENDPOINT in config.js
    // to connect directly to PostgreSQL-backed approved field metrics.
    fetch(METRICS_ENDPOINT, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Metrics fetch returned ${response.status}`);
        return response.json();
      })
      .then((payload) => {
        if (payload && Array.isArray(payload.metrics) && payload.metrics.length > 0) {
          setData(payload);
        }
      })
      .catch((error) => {
        // Silent fallback keeps prerendered baseline values visible when offline or on file://.
        if (error.name !== 'AbortError') {
          console.info('SR&C metrics: using prerendered baseline data.', error.message);
        }
      });

    return () => controller.abort();
  }, []);

  return data;
}
