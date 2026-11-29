export type StageCode = 0 | 1 | 2 | 3;
export type Stage = [
  offsetMin: number,
  durationMin: number,
  stageCode: StageCode,
];
export type Subscore =
  | 'total_duration'
  | 'stress'
  | 'awake_count'
  | 'rem_percentage'
  | 'restlessness'
  | 'light_percentage'
  | 'deep_percentage';
export interface SleepRecord {
  date: string;
  sleep_id: number;
  total_sleep_seconds: number;
  start_time_gmt: string | null;
  end_time_gmt: string | null;
  start_time_local: string | null;
  end_time_local: string | null;
  bedtime_minutes: number | null;
  waketime_minutes: number | null;
  stages: Stage[];
  deep_seconds: number;
  light_seconds: number;
  rem_seconds: number;
  awake_seconds: number;
  unmeasurable_seconds: number;
  nap_count: number;
  nap_seconds: number;
  awake_count: number | null;
  restless_moments_count: number | null;
  resting_hr: number | null;
  avg_overnight_hrv: number | null;
  hrv_status: string | null;
  body_battery_change: number | null;
  avg_spo2: number | null;
  lowest_spo2: number | null;
  avg_respiration: number | null;
  lowest_respiration: number | null;
  highest_respiration: number | null;
  avg_stress: number | null;
  confirmation_type: string | null;
  window_confirmed: boolean;
  sleep_score: number | null;
  sleep_quality_qualifier: string | null;
  score_breakdown: Record<Subscore, number | null>;
}
export type Page = 'home' | 'stages' | 'summary';
