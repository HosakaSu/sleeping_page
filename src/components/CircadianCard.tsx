import { useState } from 'react';
import config from '@config';
import { bedAxis, clock, rounded, windowStats } from '@core/sleep';
import { useText } from '@core/locale';
import { Card, Empty, Metric, Pills, type NightProps } from './shared';
const minutes = (s: string) => {
  const [h, m] = s.split(':').map(Number);
  return 60 * h + m;
};
export default function CircadianCard({ records }: NightProps) {
  const t = useText(),
    [count, setCount] = useState('14'),
    recent = records.slice(0, +count),
    { bed, wake, mid, deviation } = windowStats(recent);
  const target = bedAxis(minutes(config.goals.target_bedtime)),
    finish =
      target +
      ((minutes(config.goals.target_wake_time) - target + 1440) % 1440);
  const bars = recent
    .flatMap((n) => {
      if (n.bedtime_minutes === null || n.waketime_minutes === null) return [];
      const start = bedAxis(n.bedtime_minutes);
      return [
        {
          date: n.date,
          start,
          end: start + ((n.waketime_minutes - n.bedtime_minutes + 1440) % 1440),
        },
      ];
    })
    .reverse();
  const lo =
      Math.floor(Math.min(-120, target, ...bars.map((b) => b.start)) / 60) * 60,
    hi = Math.ceil(Math.max(600, finish, ...bars.map((b) => b.end)) / 60) * 60;
  const x = (m: number) => 48 + ((m - lo) / (hi - lo)) * 296,
    H = bars.length * 9 + 24;
  return (
    <Card
      title={t('昼夜节律', 'Circadian regularity')}
      action={
        <Pills
          values={['14', '30']}
          value={count}
          onChange={setCount}
          label={(n) => n + t('晚', 'n')}
        />
      }
    >
      {bars.length ? (
        <svg
          className="circadian"
          viewBox={`0 0 354 ${H}`}
          aria-label={t('入睡至起床时间线', 'Bedtime to wake timeline')}
        >
          {bars.map((b, i) => (
            <g key={b.date}>
              {(i % 5 === 0 || i === bars.length - 1) && (
                <text x="0" y={9 + i * 9}>
                  {b.date.slice(5)}
                </text>
              )}
              <rect
                x={x(b.start)}
                y={3 + i * 9}
                height="5"
                width={x(b.end) - x(b.start)}
                rx="2"
                fill="var(--color-accent)"
                opacity={0.5 + (0.5 * (i + 1)) / bars.length}
              >
                <title>
                  {b.date} · {clock(b.start)} → {clock(b.end)}
                </title>
              </rect>
            </g>
          ))}
          {[...new Set([target, finish])].map((m) => (
            <line
              key={m}
              x1={x(m)}
              x2={x(m)}
              y1="0"
              y2={H - 20}
              stroke="var(--color-stage-rem)"
              strokeDasharray="3 2"
            />
          ))}
          {[lo, (lo + hi) / 2, hi].map((m, i) => (
            <text
              key={m}
              x={x(m)}
              y={H - 4}
              textAnchor={i === 2 ? 'end' : 'start'}
            >
              {clock(m)}
            </text>
          ))}
        </svg>
      ) : (
        <Empty />
      )}
      <small>
        {t('目标窗口', 'Target window')} · {clock(target)} → {clock(finish)}
      </small>
      <div className="metrics two">
        <Metric label={t('平均入睡', 'Average bedtime')} value={clock(bed)} />
        <Metric label={t('平均起床', 'Average wake')} value={clock(wake)} />
        <Metric label={t('睡眠中点', 'Sleep midpoint')} value={clock(mid)} />
        <Metric
          label={t('入睡标准差', 'Bedtime consistency')}
          value={deviation === null ? '—' : `±${rounded(deviation)} min`}
        />
      </div>
    </Card>
  );
}
