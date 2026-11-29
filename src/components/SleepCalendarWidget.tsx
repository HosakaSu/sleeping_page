import { useState } from 'react';
import { hours, shift, tier, today, weekday } from '@core/sleep';
import { useText } from '@core/locale';
import { Card, type NightProps, type SelectNight } from './shared';
export default function SleepCalendarWidget({
  records,
  selected,
  select,
}: NightProps & { selected?: string; select: SelectNight }) {
  const t = useText(),
    latest = records[0]?.date ?? today(),
    [month, setMonth] = useState((selected ?? latest).slice(0, 7)),
    first = month + '-01',
    start = shift(first, -weekday(first)),
    date = new Date(first);
  const move = (d: number) =>
      new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + d, 1))
        .toISOString()
        .slice(0, 7),
    next = move(1) + '-01',
    lookup = new Map(records.map((n) => [n.date, n]));
  return (
    <Card title={t('睡眠日历', 'Sleep calendar')}>
      <div className="calendar-nav">
        <button
          aria-label={t('上月', 'Previous month')}
          onClick={() => setMonth(move(-1))}
        >
          ←
        </button>
        <b>{month}</b>
        <button
          aria-label={t('下月', 'Next month')}
          onClick={() => setMonth(move(1))}
        >
          →
        </button>
        <button onClick={() => setMonth(today().slice(0, 7))}>
          {t('本月', 'This month')}
        </button>
        <button onClick={() => setMonth(latest.slice(0, 7))}>
          {t('最近记录', 'Latest')}
        </button>
      </div>
      <div className="calendar">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((s, i) => (
          <small key={'一二三四五六日'[i]}>{t('一二三四五六日'[i], s)}</small>
        ))}
        {Array.from(
          { length: (Date.parse(next) - Date.parse(start)) / 86400000 },
          (_, i) => {
            const d = shift(start, i),
              n = lookup.get(d);
            if (d < first) return <i key={d} />;
            return (
              <button
                key={d}
                disabled={!n}
                className={selected === d ? 'chosen' : ''}
                onClick={() => n && select(n)}
                aria-label={d}
              >
                <b>{Number(d.slice(8))}</b>
                {n && (
                  <small>
                    <i
                      style={{
                        background: `var(--color-score-${tier(n.sleep_score)},var(--color-muted))`,
                      }}
                    />
                    {hours(n.total_sleep_seconds)}h
                  </small>
                )}
              </button>
            );
          }
        )}
      </div>
    </Card>
  );
}
