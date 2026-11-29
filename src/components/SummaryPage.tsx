import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  color,
  duration,
  hours,
  mean,
  percent,
  rounded,
  seconds,
  shift,
  stageEn,
  stageZh,
  weekday,
} from '@core/sleep';
import { useText } from '@core/locale';
import { Card, Empty, Metric, Pills, type NightProps } from './shared';
type Period = 'life' | 'year' | 'month' | 'week';
const group = (date: string, p: Period) =>
  p === 'life'
    ? 'life'
    : p === 'year'
      ? date.slice(0, 4)
      : p === 'month'
        ? date.slice(0, 7)
        : shift(date, -weekday(date));
export default function SummaryPage({ records }: NightProps) {
  const t = useText(),
    [period, setPeriod] = useState<Period>('life'),
    [chosen, setChosen] = useState(''),
    options = [...new Set(records.map((n) => group(n.date, period)))],
    key = options.includes(chosen) ? chosen : options[0];
  const rows = records.filter((n) => group(n.date, period) === key),
    labels = {
      life: t('全部历程', 'Life'),
      year: t('按年', 'Year'),
      month: t('按月', 'Month'),
      week: t('按周', 'Week'),
    },
    total = rows.reduce((a, n) => a + n.total_sleep_seconds, 0);
  const metrics = [
    [t('记录夜数', 'Nights'), rows.length],
    [t('累计睡眠', 'Total sleep'), hours(total) + ' h'],
    [
      t('平均睡眠', 'Average sleep'),
      duration(mean(rows.map((n) => n.total_sleep_seconds))),
    ],
    [
      t('平均评分', 'Average score'),
      rounded(mean(rows.map((n) => n.sleep_score))),
    ],
    ...[0, 2].map((c) => [
      t('平均' + stageZh[c] + '占比', 'Avg ' + stageEn[c] + ' share'),
      rows.length
        ? rounded(
            mean(rows.map((n) => percent(seconds(n, c), n.total_sleep_seconds)))
          ) + '%'
        : '—',
    ]),
    [
      t('平均静息心率', 'Average resting HR'),
      rounded(mean(rows.map((n) => n.resting_hr))) + ' bpm',
    ],
    [
      t('平均夜间 HRV', 'Average HRV'),
      rounded(mean(rows.map((n) => n.avg_overnight_hrv))) + ' ms',
    ],
  ];
  const buckets = new Map<
    string,
    { date: string; deep: number; light: number; rem: number; count: number }
  >();
  for (const n of rows.toReversed()) {
    const date =
      period === 'life' || period === 'year' ? n.date.slice(0, 7) : n.date;
    const b = buckets.get(date) ?? {
      date,
      deep: 0,
      light: 0,
      rem: 0,
      count: 0,
    };
    b.deep += n.deep_seconds;
    b.light += n.light_seconds;
    b.rem += n.rem_seconds;
    b.count++;
    buckets.set(date, b);
  }
  const data = Array.from(buckets.values(), (b) => ({
    date: b.date,
    deep: +hours(b.deep / b.count),
    light: +hours(b.light / b.count),
    rem: +hours(b.rem / b.count),
  }));
  return (
    <Card
      title={t('睡眠汇总', 'Sleep summary')}
      action={
        <Pills
          values={['life', 'year', 'month', 'week']}
          value={period}
          onChange={(p) => {
            setPeriod(p);
            setChosen('');
          }}
          label={(p) => labels[p]}
        />
      }
    >
      {period !== 'life' && options.length > 0 && (
        <select
          aria-label={labels[period]}
          value={key}
          onChange={(e) => setChosen(e.target.value)}
        >
          {options.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      )}
      <div className="summary-metrics">
        {metrics.map(([k, v]) => (
          <Metric key={k} label={String(k)} value={v} />
        ))}
      </div>
      <h3>{t('平均每晚睡眠阶段', 'Average nightly sleep stages')} · h</h3>
      {rows.length ? (
        <>
          <div className="legend">
            {['deep', 'light', 'rem'].map((s, i) => (
              <span key={s}>
                <i style={{ background: color(i) }} />
                {t(stageZh[i], stageEn[i])}
              </span>
            ))}
          </div>
          <ResponsiveContainer
            width="100%"
            height={300}
            minWidth={0}
            initialDimension={{ width: 768, height: 300 }}
          >
            <BarChart data={data} margin={{ left: -20, right: 12, top: 16 }}>
              <CartesianGrid
                vertical={false}
                stroke="var(--color-border)"
                strokeDasharray="3 4"
              />
              <XAxis
                dataKey="date"
                minTickGap={24}
                stroke="var(--color-muted)"
                fontSize={11}
              />
              <YAxis unit="h" stroke="var(--color-muted)" fontSize={11} />
              <Tooltip
                contentStyle={{
                  background: 'var(--color-card)',
                  borderColor: 'var(--color-border)',
                }}
              />
              {['deep', 'light', 'rem'].map((s, i) => (
                <Bar
                  key={s}
                  dataKey={s}
                  name={t(stageZh[i], stageEn[i])}
                  unit=" h"
                  stackId="sleep"
                  fill={color(i)}
                  maxBarSize={68}
                  isAnimationActive={false}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </>
      ) : (
        <Empty />
      )}
    </Card>
  );
}
