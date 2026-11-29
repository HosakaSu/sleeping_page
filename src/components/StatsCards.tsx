import config from '@config';
import { mean, percent, periods, rounded, shift, today } from '@core/sleep';
import { useText } from '@core/locale';
import { Card, Metric, type NightProps } from './shared';
export default function StatsCards({ records }: NightProps) {
  const t = useText(),
    end = records[0]?.date ?? today(),
    g = config.goals;
  const sum = (from: string, to: string) =>
    records.reduce(
      (a, n) =>
        a + (n.date >= from && n.date <= to ? n.total_sleep_seconds / 3600 : 0),
      0
    );
  let tracked = 0,
    goal = 0;
  for (const n of records) {
    if (n.date !== shift(end, -tracked)) break;
    if (
      goal === tracked &&
      (n.total_sleep_seconds >= g.daily_hours * 3600 ||
        (n.sleep_score ?? 0) >= g.target_score)
    )
      goal++;
    tracked++;
  }
  const total = records.reduce((a, n) => a + n.total_sleep_seconds, 0);
  return (
    <Card
      title={t('睡眠目标', 'Sleep goals')}
      action={
        <small>
          {t('截至', 'Through')} <b>{end}</b>
        </small>
      }
    >
      <div className="goals">
        {(['year', 'month', 'week'] as const).map((kind, i) => {
          const [start, prev, last] = periods(end, kind),
            value = sum(start, end),
            previous = sum(prev, last),
            delta = Number((value - previous).toFixed(1)),
            target = [g.yearly_hours, g.monthly_hours, g.weekly_hours][i];
          return (
            <div className="goal" key={kind}>
              <small>
                {
                  [
                    t('年度睡眠', 'Yearly sleep'),
                    t('月度睡眠', 'Monthly sleep'),
                    t('每周睡眠', 'Weekly sleep'),
                  ][i]
                }
              </small>
              <strong>
                {value.toLocaleString(undefined, { maximumFractionDigits: 1 })}
                <em> h</em>
              </strong>
              <progress value={Math.min(value, target)} max={target || 1} />
              <div className="goal-caption">
                <b>{Math.round(percent(value, target))}%</b> / {target} h
              </div>
              <small>
                {
                  [
                    t('vs 去年同期', 'vs last year'),
                    t('vs 上月同期', 'vs last month'),
                    t('vs 上周同期', 'vs last week'),
                  ][i]
                }{' '}
                <b>
                  {previous
                    ? (delta > 0 ? '+' : '') + delta.toFixed(1) + 'h'
                    : '—'}
                </b>
              </small>
            </div>
          );
        })}
      </div>
      <div className="metrics three">
        <Metric
          label={t('平均评分 / 目标', 'Avg score / target')}
          value={`${rounded(mean(records.map((n) => n.sleep_score)))} / ${g.target_score}`}
        />
        <Metric
          label={t('恢复性睡眠', 'Restorative sleep')}
          value={
            total
              ? Math.round(
                  percent(
                    records.reduce(
                      (a, n) => a + n.deep_seconds + n.rem_seconds,
                      0
                    ),
                    total
                  )
                ) + '%'
              : '—'
          }
        />
        <Metric
          label={t('连续达标 / 连续记录', 'Goal / tracked streak')}
          value={`${goal} / ${tracked} ${t('晚', 'n')}`}
        />
      </div>
    </Card>
  );
}
