import { useState } from 'react';
import { clock, duration, matches, years, type Quality } from '@core/sleep';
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
export const PAGE_SIZE = 16;
export default function SleepLog({
  records,
  selected,
  select,
}: NightProps & { selected?: string; select: SelectNight }) {
  const t = useText(),
    [year, setYear] = useState('all'),
    [quality, setQuality] = useState<Quality>('all'),
    [page, setPage] = useState(() =>
      Math.floor(
        Math.max(
          0,
          records.findIndex((n) => n.date === selected)
        ) / PAGE_SIZE
      )
    );
  const rows = records.filter(
      (n) => (year === 'all' || n.date.startsWith(year)) && matches(n, quality)
    ),
    pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  return (
    <Card
      title={t('睡眠日志', 'Sleep log')}
      action={
        <small>
          {rows.length} {t('晚', 'nights')}
        </small>
      }
    >
      <Pills
        values={['all', ...years(records)]}
        value={year}
        onChange={(y) => {
          setYear(y);
          setPage(0);
        }}
        label={(y) => (y === 'all' ? t('全部年份', 'All years') : y)}
      />
      <QualityFilter
        value={quality}
        onChange={(q) => {
          setQuality(q);
          setPage(0);
        }}
      />
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {[
                t('日期', 'Date'),
                t('睡眠窗口', 'Window'),
                t('时长', 'Duration'),
                t('评分', 'Score'),
                t('睡眠阶段', 'Stages'),
                'RHR / HRV / Δ',
              ].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((n) => (
              <tr
                key={n.date}
                className={n.date === selected ? 'active' : ''}
                onClick={() => select(n)}
              >
                <td>
                  <button
                    className="date-button"
                    onClick={(e) => {
                      e.stopPropagation();
                      select(n);
                    }}
                  >
                    {n.date}
                  </button>
                </td>
                <td>
                  {clock(n.bedtime_minutes)} → {clock(n.waketime_minutes)}
                </td>
                <td>{duration(n.total_sleep_seconds)}</td>
                <td>
                  <Score n={n.sleep_score} />
                </td>
                <td>
                  <StageBar night={n} />
                </td>
                <td>
                  {n.resting_hr ?? '—'} bpm · {n.avg_overnight_hrv ?? '—'} ms ·{' '}
                  {n.body_battery_change === null
                    ? '—'
                    : (n.body_battery_change >= 0 ? '+' : '') +
                      n.body_battery_change}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && <Empty />}
      <div className="pager">
        <Legend />
        <div>
          <button
            disabled={!page}
            onClick={() => setPage(page - 1)}
            aria-label={t('上一页', 'Previous page')}
          >
            ←
          </button>{' '}
          {page + 1} / {pages}{' '}
          <button
            disabled={page + 1 >= pages}
            onClick={() => setPage(page + 1)}
            aria-label={t('下一页', 'Next page')}
          >
            →
          </button>
        </div>
      </div>
    </Card>
  );
}
