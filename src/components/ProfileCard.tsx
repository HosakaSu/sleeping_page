import config from '@config';
import {
  clock,
  duration,
  hours,
  mean,
  rounded,
  windowStats,
  years,
} from '@core/sleep';
import { useText } from '@core/locale';
import { Metric, Score, type NightProps } from './shared';
export default function ProfileCard({ records }: NightProps) {
  const t = useText(),
    { bed, wake } = windowStats(records),
    latest = records[0];
  return (
    <section className="card profile">
      <div className="profile-head">
        <div className="avatar" aria-hidden="true">
          <b>{config.athlete.slice(0, 1)}</b>
          <img
            alt=""
            src={config.avatar}
            onError={(e) => {
              e.currentTarget.hidden = true;
            }}
          />
        </div>
        <div>
          <h2>{config.athlete}</h2>
          <small>{config.title}</small>
        </div>
        <span className="moon" aria-hidden="true">
          ☾
        </span>
      </div>
      <div className="metrics three">
        <Metric
          label={t('累计睡眠', 'Total sleep')}
          value={
            hours(records.reduce((a, n) => a + n.total_sleep_seconds, 0)) + ' h'
          }
        />
        <Metric
          label={t('记录夜数', 'Nights tracked')}
          value={records.length}
        />
        <Metric
          label={t('记录年数', 'Years tracked')}
          value={years(records).length}
        />
      </div>
      <div className="profile-row">
        <small>{t('平均睡眠窗口', 'Average window')}</small>
        <b>
          {clock(bed)} → {clock(wake)}
        </b>
      </div>
      <div className="profile-row">
        <small>{t('平均睡眠评分', 'Average score')}</small>
        <b>{rounded(mean(records.map((n) => n.sleep_score)))}</b>
      </div>
      {latest && (
        <div className="profile-row">
          <small>
            {t('最近一晚', 'Latest night')} · {latest.date}
          </small>
          <span>
            {duration(latest.total_sleep_seconds)}{' '}
            <Score n={latest.sleep_score} />
          </span>
        </div>
      )}
    </section>
  );
}
