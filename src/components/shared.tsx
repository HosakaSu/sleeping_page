import type { ReactNode } from 'react';
import { useText } from '@core/locale';
import {
  color,
  qualities,
  seconds,
  stageZh,
  stageEn,
  stages,
  tier,
  type Quality,
} from '@core/sleep';
import type { SleepRecord } from '@core/types';
export type NightProps = { records: SleepRecord[] };
export type SelectNight = (night: SleepRecord) => void;
export function Card({
  title,
  action,
  children,
  id,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  id?: string;
}) {
  return (
    <section className="card" id={id}>
      <div className="card-head">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
export function Empty() {
  const t = useText();
  return <p className="empty">{t('没有睡眠记录', 'No sleep records')}</p>;
}
export function Pills<T extends string>({
  values,
  value,
  onChange,
  label,
}: {
  values: readonly T[];
  value: T;
  onChange: (v: T) => void;
  label?: (v: T) => string;
}) {
  return (
    <div className="pills">
      {values.map((v) => (
        <button key={v} aria-pressed={v === value} onClick={() => onChange(v)}>
          {label?.(v) ?? v}
        </button>
      ))}
    </div>
  );
}
export function QualityFilter({
  value,
  onChange,
}: {
  value: Quality;
  onChange: (q: Quality) => void;
}) {
  const t = useText();
  const labels = {
    all: t('全部', 'All'),
    score: t('评分 85+', 'Score 85+'),
    duration: t('8小时+', '8h+'),
    deep: t('深睡 1.5h+', 'Deep 1.5h+'),
    nap: t('含小睡', 'With nap'),
  };
  return (
    <Pills
      values={qualities}
      value={value}
      onChange={onChange}
      label={(q) => labels[q]}
    />
  );
}
export function Score({ n }: { n: number | null }) {
  return (
    <strong
      className="badge"
      style={{ color: `var(--color-score-${tier(n)},var(--color-muted))` }}
    >
      {n ?? '—'}
    </strong>
  );
}
export function StageBar({ night }: { night: SleepRecord }) {
  const t = useText();
  return (
    <div className="stagebar" aria-label={t('阶段占比', 'Stage proportions')}>
      {stages.map((s, i) => (
        <i
          key={s}
          style={{ flexGrow: seconds(night, i), background: color(i) }}
        />
      ))}
    </div>
  );
}
export function Legend() {
  const t = useText();
  return (
    <div className="legend">
      {stages.map((s, i) => (
        <span key={s}>
          <i style={{ background: color(i) }} />
          {t(stageZh[i], stageEn[i])}
        </span>
      ))}
    </div>
  );
}
export function Metric({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="metric">
      <small>{label}</small>
      <strong>{value}</strong>
    </div>
  );
}
