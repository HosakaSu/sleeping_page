import type { SleepRecord, Stage, StageCode } from '../core/types';
function generate(): SleepRecord[] {
  let seed = 419;
  const pick = (min: number, max: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return min + Math.floor((seed / 2 ** 32) * (max - min + 1));
  };
  return Array.from({ length: 150 }, (_, i) => {
    const midnight = Date.UTC(2025, 10, 1 + i),
      date = new Date(midnight).toISOString().slice(0, 10);
    const weekend = [0, 6].includes(new Date(midnight).getUTCDay());
    const bed = pick(-77, 5) + (weekend ? 42 : 0),
      start = midnight + bed * 60000;
    const stages: Stage[] = [],
      totals = [0, 0, 0, 0];
    let elapsed = 0;
    const add = (code: StageCode, min: number) => {
      stages.push([elapsed, min, code]);
      totals[code] += min;
      elapsed += min;
    };
    const cycles = weekend ? pick(5, 6) : pick(0, 9) === 0 ? 4 : 5;
    for (let c = 0; c < cycles; c++) {
      add(1, pick(19, 31));
      add(0, pick(19, 27) - 3 * c);
      add(1, pick(17, 29));
      add(2, pick(8, 17) + 4 * c);
      if (pick(0, 3) > 0) add(3, pick(1, 5));
    }
    const end = start + elapsed * 60000,
      total = elapsed - totals[3],
      score = Math.min(
        95,
        Math.max(58, Math.round(78 + (total - 435) * 0.25 + pick(-13, 12)))
      );
    const stamp = (t: number) => new Date(t).toISOString().slice(0, 19);
    const nap = pick(0, 9) === 0 ? pick(15, 45) * 60 : 0,
      hrv = pick(52, 78);
    return {
      date,
      sleep_id: Number(date.replaceAll('-', '')),
      total_sleep_seconds: total * 60,
      start_time_local: stamp(start),
      end_time_local: stamp(end),
      start_time_gmt: stamp(start - 8 * 3600000) + 'Z',
      end_time_gmt: stamp(end - 8 * 3600000) + 'Z',
      bedtime_minutes: (bed + 1440) % 1440,
      waketime_minutes: (bed + elapsed + 1440) % 1440,
      stages,
      deep_seconds: totals[0] * 60,
      light_seconds: totals[1] * 60,
      rem_seconds: totals[2] * 60,
      awake_seconds: totals[3] * 60,
      unmeasurable_seconds: 0,
      nap_count: Number(nap > 0),
      nap_seconds: nap,
      awake_count: stages.filter((s) => s[2] === 3).length,
      restless_moments_count: pick(8, 27),
      resting_hr: pick(48, 58),
      avg_overnight_hrv: hrv,
      hrv_status: hrv < 55 ? 'LOW' : 'BALANCED',
      body_battery_change: pick(38, 82),
      avg_spo2: pick(94, 98),
      lowest_spo2: pick(90, 93),
      avg_respiration: pick(13, 16),
      lowest_respiration: 11,
      highest_respiration: 18,
      avg_stress: pick(10, 24),
      confirmation_type: 'ENHANCED_CONFIRMED_FINAL',
      window_confirmed: true,
      sleep_score: score,
      sleep_quality_qualifier:
        score >= 85
          ? 'EXCELLENT'
          : score >= 75
            ? 'GOOD'
            : score >= 60
              ? 'FAIR'
              : 'POOR',
      score_breakdown: {
        total_duration: score,
        stress: pick(68, 98),
        awake_count: pick(70, 96),
        rem_percentage: pick(72, 95),
        restlessness: pick(64, 94),
        light_percentage: pick(73, 96),
        deep_percentage: pick(61, 95),
      },
    };
  });
}
export const sampleSleeps = generate();
