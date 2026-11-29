import { duration } from '@core/sleep';
import { useText } from '@core/locale';
import { Card, Empty, type NightProps, type SelectNight } from './shared';
export default function PersonalBest({
  records,
  select,
}: NightProps & { select: SelectNight }) {
  const t = useText(),
    keys = [
      'sleep_score',
      'total_sleep_seconds',
      'deep_seconds',
      'rem_seconds',
      'body_battery_change',
    ] as const;
  return (
    <Card title={t('个人最佳', 'Personal bests')}>
      {!records.length && <Empty />}
      {keys.map((k, i) => {
        const best = records.reduce<(typeof records)[number] | undefined>(
          (best, n) =>
            n[k] !== null && (!best || n[k]! > best[k]!) ? n : best,
          undefined
        );
        if (!best) return null;
        const v = best[k]!;
        return (
          <button className="best" key={k} onClick={() => select(best)}>
            <span>
              {
                [
                  t('最佳睡眠评分', 'Highest score'),
                  t('最长单次睡眠', 'Longest sleep'),
                  t('最长深睡', 'Most deep sleep'),
                  t('最长快速眼动', 'Most REM sleep'),
                  t('最高电量恢复', 'Best battery recovery'),
                ][i]
              }
              <small>{best.date}</small>
            </span>
            <b>
              {i === 0 ? v : i === 4 ? (v >= 0 ? '+' : '') + v : duration(v)} ↗
            </b>
          </button>
        );
      })}
    </Card>
  );
}
