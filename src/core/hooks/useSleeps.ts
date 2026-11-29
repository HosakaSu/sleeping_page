import { useMemo } from 'react';
import raw from '@/static/sleeps.json';
import { sampleSleeps } from '@/static/sample-sleeps';
import config from '@config';
import type { SleepRecord } from '../types';
export const USE_DEMO_WHEN_EMPTY = config.use_demo_when_empty ?? true;
export function selectSleeps(real: SleepRecord[], demo: boolean) {
  const isDemoData = !real.length && demo;
  return {
    isDemoData,
    records: [...(isDemoData ? sampleSleeps : real)].sort((a, b) =>
      b.date.localeCompare(a.date)
    ),
  };
}
export function useSleeps() {
  return useMemo(
    () => selectSleeps(raw as SleepRecord[], USE_DEMO_WHEN_EMPTY),
    []
  );
}
