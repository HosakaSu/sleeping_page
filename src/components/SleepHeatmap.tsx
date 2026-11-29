import { useRef, useState } from 'react';
import {
  clock,
  duration,
  shift,
  stageZh,
  stageEn,
  stages,
  seconds,
  tier,
  weekday,
  years,
} from '@core/sleep';
import { useText } from '@core/locale';
import type { SleepRecord } from '@core/types';
import { exportCard } from '@/utils/exportCard';
import { Pills, type NightProps, type SelectNight } from './shared';
type Metric = 'score' | 'duration' | 'restorative';
function shade(n: SleepRecord, metric: Metric) {
  if (metric === 'score')
    return `var(--color-score-${tier(n.sleep_score)},var(--cell))`;
  const ratio =
    metric === 'duration'
      ? n.total_sleep_seconds / 36000
      : (n.rem_seconds + n.deep_seconds) / 14400;
  return `color-mix(in srgb,var(--color-stage-${metric === 'duration' ? 'deep' : 'rem'}) ${Math.min(100, Math.round(ratio * 4) * 23)}%,var(--cell))`;
}
export default function SleepHeatmap({
  records,
  year,
  setYear,
  select,
  selected,
}: NightProps & {
  year: string;
  setYear: (y: string) => void;
  select: SelectNight;
  selected?: string;
}) {
  const t = useText(),
    ref = useRef<HTMLElement>(null);
  const [metric, setMetric] = useState<Metric>('score'),
    [tip, setTip] = useState<{ n: SleepRecord; x: number; y: number } | null>(
      null
    ),
    [exporting, setExporting] = useState(false),
    [error, setError] = useState(false);
  const first = year + '-01-01',
    start = shift(first, -weekday(first)),
    last = year + '-12-31',
    weeks = Math.ceil(
      ((Date.parse(last) - Date.parse(start)) / 86400000 + 1) / 7
    );
  const lookup = new Map(records.map((n) => [n.date, n]));
  const metricLabels = {
    score: t('评分', 'Score'),
    duration: t('时长', 'Duration'),
    restorative: t('深睡+REM', 'Restorative'),
  };
  const ranks = {
    excellent: t('优秀', 'Excellent'),
    good: t('良好', 'Good'),
    fair: t('一般', 'Fair'),
    poor: t('较差', 'Poor'),
    missing: '—',
  };
  async function download() {
    if (!ref.current) return;
    setExporting(true);
    setError(false);
    try {
      await exportCard(ref.current, `sleep-${year}-${metric}.png`);
    } catch {
      setError(true);
    } finally {
      setExporting(false);
    }
  }
  function inspect(n: SleepRecord, el: HTMLElement) {
    const r = el.getBoundingClientRect();
    setTip({
      n,
      x: Math.max(8, Math.min(window.innerWidth - 264, r.left)),
      y:
        r.bottom + 184 < window.innerHeight
          ? r.bottom + 8
          : Math.max(8, r.top - 184),
    });
  }
  return (
    <section className="card" ref={ref}>
      <div className="card-head">
        <h2>{t('睡眠热力图', 'Sleep heatmap')}</h2>
        <button data-export-hidden="" onClick={download} disabled={exporting}>
          {exporting ? '…' : '↓ PNG'}
        </button>
      </div>
      <div className="filter-line">
        <Pills value={year} values={years(records)} onChange={setYear} />
        <Pills
          value={metric}
          values={['score', 'duration', 'restorative']}
          onChange={setMetric}
          label={(v) => metricLabels[v]}
        />
      </div>
      <div className="scroll">
        <div
          className="heatgrid"
          style={{
            gridTemplateColumns: `24px repeat(${weeks},minmax(7px,1fr))`,
          }}
        >
          <span />
          {Array.from({ length: weeks }, (_, w) => {
            const date = shift(start, w * 7 + 6);
            return (
              <small key={date}>
                {Number(date.slice(8)) <= 7 && date.startsWith(year)
                  ? t(
                      Number(date.slice(5, 7)) + '月',
                      new Date(date).toLocaleDateString('en', {
                        month: 'short',
                        timeZone: 'UTC',
                      })
                    )
                  : ''}
              </small>
            );
          })}
          {Array.from({ length: 7 }, (_, d) => (
            <div className="heatrow" key={d}>
              <small>
                {d % 2 === 0
                  ? t(
                      ['一', '', '三', '', '五', '', '日'][d],
                      ['M', '', 'W', '', 'F', '', 'S'][d]
                    )
                  : ''}
              </small>
              {Array.from({ length: weeks }, (_, w) => {
                const date = shift(start, w * 7 + d),
                  n = lookup.get(date);
                return !date.startsWith(year) ? (
                  <i key={date} />
                ) : n ? (
                  <button
                    key={date}
                    className={'cell' + (date === selected ? ' selected' : '')}
                    aria-label={date + ' ' + duration(n.total_sleep_seconds)}
                    style={{ background: shade(n, metric) }}
                    onFocus={(e) => inspect(n, e.currentTarget)}
                    onMouseEnter={(e) => inspect(n, e.currentTarget)}
                    onMouseLeave={() => setTip(null)}
                    onBlur={() => setTip(null)}
                    onClick={() => {
                      setTip(null);
                      select(n);
                    }}
                  />
                ) : (
                  <i className="cell" key={date} />
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="heat-foot">
        <small>
          {year} · {metricLabels[metric]}
        </small>
        <div className="legend">
          {metric === 'score' ? (
            (['poor', 'fair', 'good', 'excellent'] as const).map((k) => (
              <span key={k}>
                <i style={{ background: `var(--color-score-${k})` }} />
                {ranks[k]}
              </span>
            ))
          ) : (
            <span>
              {t('少', 'Less')} <i className={'scale ' + metric} />
              {t('多', 'More')}
            </span>
          )}
        </div>
      </div>
      {error && (
        <p role="alert">
          {t('导出失败，请重试', 'Export failed. Please retry.')}
        </p>
      )}
      {tip && (
        <div
          role="tooltip"
          data-export-hidden=""
          className="heat-tip"
          style={{ left: tip.x, top: tip.y }}
        >
          <b>{tip.n.date}</b>
          <div>
            {duration(tip.n.total_sleep_seconds)} · {tip.n.sleep_score ?? '—'} ·{' '}
            {ranks[tier(tip.n.sleep_score)]}
          </div>
          <div>
            {clock(tip.n.bedtime_minutes)} → {clock(tip.n.waketime_minutes)}
          </div>
          <div>
            {stages.map((s, i) => (
              <span key={s}>
                {t(stageZh[i], stageEn[i])} {duration(seconds(tip.n, i))}{' '}
              </span>
            ))}
          </div>
          <div>
            RHR {tip.n.resting_hr ?? '—'} bpm · HRV{' '}
            {tip.n.avg_overnight_hrv ?? '—'} ms
          </div>
        </div>
      )}
    </section>
  );
}
