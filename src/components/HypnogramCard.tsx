import { useState } from 'react';
import type { SleepRecord, Stage, Subscore } from '@core/types';
import {
  clock,
  color,
  duration,
  percent,
  seconds,
  stageEn,
  stageZh,
  stages,
} from '@core/sleep';
import { useText } from '@core/locale';
import { Card, Empty, Metric, Score, StageBar } from './shared';
function Hypnogram({ n }: { n: SleepRecord }) {
  const t = useText(),
    [active, setActive] = useState<Stage | null>(null),
    start = n.bedtime_minutes;
  if (!n.stages.length)
    return (
      <div className="fallback">
        <StageBar night={n} />
        <small>{t('仅有阶段汇总', 'Stage totals only')}</small>
      </div>
    );
  const elapsed =
    n.start_time_gmt && n.end_time_gmt
      ? (Date.parse(n.end_time_gmt) - Date.parse(n.start_time_gmt)) / 60000
      : 0;
  const span = n.stages.reduce((a, [o, d]) => Math.max(a, o + d), elapsed || 1);
  const x = (offset: number) => 62 + (offset / span) * 310,
    y = (code: number) => 18 + (3 - code) * 25;
  const label = (off: number) => clock(start === null ? null : start + off);
  return (
    <div className="hypno">
      <svg
        viewBox="0 0 382 126"
        aria-label={t('交互式睡眠波谱', 'Interactive sleep hypnogram')}
        onMouseLeave={() => setActive(null)}
      >
        {stages.map((s, i) => (
          <g key={s}>
            <text x="0" y={y(i) + 3}>
              {t(stageZh[i], stageEn[i])}
            </text>
            <line x1="62" x2="372" y1={y(i)} y2={y(i)} className="guide" />
          </g>
        ))}
        {n.stages.map((stage, i) => {
          const [o, d, c] = stage,
            prev = n.stages[i - 1];
          return (
            <g
              key={stage.join('-')}
              onMouseEnter={() => setActive(stage)}
              onFocus={() => setActive(stage)}
              onBlur={() => setActive(null)}
              tabIndex={0}
              aria-label={`${label(o)} ${t(stageZh[c], stageEn[c])} ${d} min`}
            >
              {prev && prev[0] + prev[1] === o && (
                <path
                  d={`M${x(o)} ${y(prev[2])} V${y(c)}`}
                  stroke={color(c)}
                  opacity=".65"
                  strokeWidth="1.6"
                />
              )}
              <rect
                x={x(o)}
                y={y(c) - 4}
                width={(310 * d) / span}
                height="8"
                rx="1.5"
                fill={color(c)}
              />
              <rect
                x={x(o)}
                y="4"
                width={(310 * d) / span}
                height="98"
                fill="transparent"
              />
            </g>
          );
        })}
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <text
            key={f}
            x={x(span * f)}
            y="117"
            textAnchor={f === 1 ? 'end' : f === 0 ? 'start' : 'middle'}
          >
            {f === 1 && n.waketime_minutes !== null
              ? clock(n.waketime_minutes)
              : label(span * f)}
          </text>
        ))}
      </svg>
      {active && (
        <output>
          {label(active[0])} → {label(active[0] + active[1])} ·{' '}
          {t(stageZh[active[2]], stageEn[active[2]])} · {active[1]} min
        </output>
      )}
    </div>
  );
}
export default function HypnogramCard({
  night: n,
  historical,
  clear,
}: {
  night?: SleepRecord;
  historical: boolean;
  clear: () => void;
}) {
  const t = useText();
  if (!n)
    return (
      <Card id="hypnogram" title={t('夜间睡眠波谱', 'Nightly hypnogram')}>
        <Empty />
      </Card>
    );
  const total = stages.reduce(
    (a, _, i) => a + seconds(n, i),
    n.unmeasurable_seconds
  );
  const labels: Record<Subscore, string> = {
    total_duration: t('总时长', 'Duration'),
    stress: t('压力', 'Stress'),
    awake_count: t('清醒次数', 'Awakenings'),
    rem_percentage: t('快速眼动占比', 'REM share'),
    restlessness: t('躁动', 'Restlessness'),
    light_percentage: t('浅睡占比', 'Light share'),
    deep_percentage: t('深睡占比', 'Deep share'),
  };
  const scores = Object.entries(n.score_breakdown).filter(
    (entry): entry is [Subscore, number] => entry[1] !== null
  );
  const status: Record<string, string> = {
    BALANCED: t('平衡', 'Balanced'),
    LOW: t('偏低', 'Low'),
    UNBALANCED: t('不平衡', 'Unbalanced'),
    POOR: t('较差', 'Poor'),
  };
  return (
    <Card
      id="hypnogram"
      title={t('夜间睡眠波谱', 'Nightly hypnogram')}
      action={
        historical ? (
          <button onClick={clear}>{t('清除选择', 'Clear selection')}</button>
        ) : (
          <small>{t('最近记录', 'Latest night')}</small>
        )
      }
    >
      <div className="night-heading">
        <b>{n.date}</b>
        <span className="tag">
          {n.window_confirmed
            ? t('已确认', 'Confirmed')
            : t('未确认', 'Unconfirmed')}
        </span>
        <Score n={n.sleep_score} />
      </div>
      <div className="sleep-window">
        {clock(n.bedtime_minutes)} <em>→</em> {clock(n.waketime_minutes)}
      </div>
      <small>
        {t('总睡眠', 'Total sleep')} <b>{duration(n.total_sleep_seconds)}</b>{' '}
        {n.nap_count > 0 && (
          <span className="tag">
            {t('小睡', 'Nap')} +{duration(n.nap_seconds)}
          </span>
        )}
      </small>
      <Hypnogram key={n.date} n={n} />
      <div className="breakdown">
        {stages.map((s, i) => (
          <div key={s} style={{ borderColor: color(i) }}>
            <small>{t(stageZh[i], stageEn[i])}</small>
            <b>{duration(seconds(n, i))}</b>
            <small>{percent(seconds(n, i), total).toFixed(0)}%</small>
          </div>
        ))}
      </div>
      <h3>{t('夜间体征', 'Overnight vitals')}</h3>
      <div className="metrics three vitals">
        <Metric
          label={t('静息心率', 'Resting HR')}
          value={(n.resting_hr ?? '—') + ' bpm'}
        />
        <Metric
          label={
            'HRV' +
            (n.hrv_status ? ' · ' + (status[n.hrv_status] ?? n.hrv_status) : '')
          }
          value={(n.avg_overnight_hrv ?? '—') + ' ms'}
        />
        <Metric
          label={t('身体电量', 'Body Battery')}
          value={
            n.body_battery_change === null
              ? '—'
              : (n.body_battery_change >= 0 ? '+' : '') + n.body_battery_change
          }
        />
        <Metric label="SpO₂" value={(n.avg_spo2 ?? '—') + '%'} />
        <Metric
          label={t('呼吸频率', 'Respiration')}
          value={(n.avg_respiration ?? '—') + ' brpm'}
        />
        <Metric
          label={t('睡眠压力', 'Sleep stress')}
          value={n.avg_stress ?? '—'}
        />
      </div>
      {scores.length > 0 && (
        <details>
          <summary>{t('评分明细', 'Score breakdown')}</summary>
          {scores.map(([k, v]) => (
            <div className="subscore" key={k}>
              <small>{labels[k]}</small>
              <progress value={v} max={100} />
              <b>{v}</b>
            </div>
          ))}
        </details>
      )}
    </Card>
  );
}
