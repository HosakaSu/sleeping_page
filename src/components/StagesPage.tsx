import { useState } from 'react';
import {
  clock,
  color,
  duration,
  matches,
  years,
  type Quality,
} from '@core/sleep';
import { useText } from '@core/locale';
import {
  Card,
  Empty,
  Legend,
  Pills,
  QualityFilter,
  Score,
  StageBar,
  type NightProps,
  type SelectNight,
} from './shared';
export default function StagesPage({
  records,
  select,
}: NightProps & { select: SelectNight }) {
  const t = useText(),
    [year, setYear] = useState('all'),
    [quality, setQuality] = useState<Quality>('all'),
    filtered = records.filter(
      (n) => (year === 'all' || n.date.startsWith(year)) && matches(n, quality)
    );
  return (
    <Card
      title={t('睡眠波谱墙', 'Sleep Architecture Wall')}
      action={<Legend />}
    >
      <div className="filter-line">
        <Pills
          values={['all', ...years(records)]}
          value={year}
          onChange={setYear}
          label={(v) => (v === 'all' ? t('全部年份', 'All years') : v)}
        />
        <QualityFilter value={quality} onChange={setQuality} />
      </div>
      {!filtered.length && <Empty />}
      <div className="wall">
        {filtered.map((n) => {
          const width = n.stages.reduce((a, [o, d]) => Math.max(a, o + d), 1);
          return (
            <button key={n.date} onClick={() => select(n)}>
              <div>
                <b>{n.date}</b>
                <Score n={n.sleep_score} />
              </div>
              {n.stages.length ? (
                <svg
                  viewBox={`0 0 ${width} 30`}
                  preserveAspectRatio="none"
                  aria-label={t('睡眠阶段', 'Sleep stages')}
                >
                  {n.stages.map(([o, d, c]) => (
                    <rect
                      key={[o, d, c].join('-')}
                      x={o}
                      width={d}
                      y={3 * (3 - c)}
                      height={30 - 3 * (3 - c)}
                      fill={color(c)}
                    />
                  ))}
                </svg>
              ) : (
                <StageBar night={n} />
              )}
              <div>
                <small>
                  {clock(n.bedtime_minutes)} → {clock(n.waketime_minutes)}
                </small>
                <small>{duration(n.total_sleep_seconds)}</small>
              </div>
            </button>
          );
        })}
      </div>
    </Card>
  );
}
