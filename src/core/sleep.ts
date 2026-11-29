import type { SleepRecord as Night } from './types';
export const stages = ['deep', 'light', 'rem', 'awake'] as const;
export const stageZh = ['深睡', '浅睡', '快速眼动', '清醒'];
export const stageEn = ['Deep', 'Light', 'REM', 'Awake'];
export const color = (code: number) => `var(--color-stage-${stages[code]})`;
export const seconds = (n: Night, code: number) => n[`${stages[code]}_seconds`];
export const hours = (s: number) => (s / 3600).toFixed(1);
export const duration = (s: number | null) => {
  if (s === null) return '—';
  const m = Math.round(s / 60);
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
};
export const clock = (m: number | null) => {
  if (m === null) return '—';
  const v = ((Math.round(m) % 1440) + 1440) % 1440;
  return [Math.floor(v / 60), v % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
};
export const mean = (values: (number | null)[]) => {
  const nums = values.filter((v) => v !== null);
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
};
export const rounded = (n: number | null) => (n === null ? '—' : Math.round(n));
export const percent = (n: number, total: number) =>
  total ? (100 * n) / total : 0;
export const tier = (s: number | null) =>
  s === null
    ? 'missing'
    : s >= 85
      ? 'excellent'
      : s >= 75
        ? 'good'
        : s >= 60
          ? 'fair'
          : 'poor';
export const shift = (date: string, days: number) =>
  new Date(Date.parse(date) + 86400000 * days).toISOString().slice(0, 10);
export const weekday = (date: string) => (new Date(date).getUTCDay() + 6) % 7;
export const today = () => {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
};
export const years = (ns: Night[]) =>
  [...new Set(ns.map((n) => n.date.slice(0, 4)))].sort().reverse();
export const qualities = ['all', 'score', 'duration', 'deep', 'nap'] as const;
export type Quality = (typeof qualities)[number];
export const matches = (n: Night, q: Quality) =>
  ({
    all: true,
    score: (n.sleep_score ?? 0) >= 85,
    duration: n.total_sleep_seconds >= 28800,
    deep: n.deep_seconds >= 5400,
    nap: n.nap_count > 0 || n.nap_seconds > 0,
  })[q];
export const bedAxis = (m: number) => (m >= 720 ? m - 1440 : m);
export function windowStats(ns: Night[]) {
  const beds = ns.flatMap((n) =>
    n.bedtime_minutes === null ? [] : [bedAxis(n.bedtime_minutes)]
  );
  const wakes = ns.flatMap((n) =>
    n.waketime_minutes === null
      ? []
      : [
          n.waketime_minutes < 720
            ? n.waketime_minutes
            : n.waketime_minutes - 1440,
        ]
  );
  const bed = mean(beds),
    wake = mean(wakes);
  const mid = mean(
    ns.flatMap((n) => {
      if (n.bedtime_minutes === null || n.waketime_minutes === null) return [];
      return [
        bedAxis(n.bedtime_minutes) +
          ((n.waketime_minutes - n.bedtime_minutes + 1440) % 1440) / 2,
      ];
    })
  );
  return {
    bed,
    wake,
    mid,
    deviation:
      bed === null
        ? null
        : Math.sqrt(mean(beds.map((v) => (v - bed) ** 2)) ?? 0),
  };
}
export function periods(date: string, kind: 'year' | 'month' | 'week') {
  const d = new Date(date),
    y = d.getUTCFullYear(),
    m = d.getUTCMonth(),
    day = d.getUTCDate();
  const first = (yy: number, mm: number, dd: number) =>
    new Date(Date.UTC(yy, mm, dd)).toISOString().slice(0, 10);
  if (kind === 'week') {
    const start = shift(date, -weekday(date));
    return [start, shift(start, -7), shift(date, -7)];
  }
  const py = kind === 'year' ? y - 1 : y,
    pm = kind === 'year' ? m : m - 1;
  return [
    first(y, kind === 'year' ? 0 : m, 1),
    first(py, kind === 'year' ? 0 : pm, 1),
    first(
      py,
      pm,
      Math.min(day, new Date(Date.UTC(py, pm + 1, 0)).getUTCDate())
    ),
  ];
}
