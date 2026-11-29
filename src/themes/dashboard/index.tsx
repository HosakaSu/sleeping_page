import { lazy, Suspense, useEffect, useState } from 'react';
import config from '@config';
import { LocaleContext, useText } from '@core/locale';
import { today } from '@core/sleep';
import type { Page, SleepRecord } from '@core/types';
import { useSleeps } from '@/hooks';
import Header, { href } from '@/components/Header';
import StatsCards from '@/components/StatsCards';
import SleepHeatmap from '@/components/SleepHeatmap';
import SleepLog from '@/components/SleepLog';
import ProfileCard from '@/components/ProfileCard';
import HypnogramCard from '@/components/HypnogramCard';
import CircadianCard from '@/components/CircadianCard';
import PersonalBest from '@/components/PersonalBest';
import SleepCalendarWidget from '@/components/SleepCalendarWidget';
import StagesPage from '@/components/StagesPage';
import './index.css';
const SummaryPage = lazy(() => import('@/components/SummaryPage'));
const currentYear = new Date().getFullYear();
const route = (): Page => {
  const p = location.pathname
    .slice(import.meta.env.BASE_URL.length)
    .replace(/\/$/, '');
  return p === 'stages' || p === 'summary' ? p : 'home';
};
function stored(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Storage may be disabled. */
  }
}
export default function Dashboard() {
  const [locale, setLocale] = useState<'zh' | 'en'>(() => {
    const l = stored('locale');
    return l === 'zh' || l === 'en' ? l : config.locale;
  });
  useEffect(() => {
    document.documentElement.lang = locale;
    save('locale', locale);
  }, [locale]);
  return (
    <LocaleContext value={locale}>
      <DashboardView
        toggleLocale={() => setLocale(locale === 'zh' ? 'en' : 'zh')}
      />
    </LocaleContext>
  );
}
function DashboardView({ toggleLocale }: { toggleLocale: () => void }) {
  const t = useText(),
    { records, isDemoData } = useSleeps(),
    latest = records[0];
  const [page, setPage] = useState(route),
    [dark, setDark] = useState(
      () => (stored('theme') ?? config.theme) !== 'light'
    ),
    [banner, setBanner] = useState(true);
  const [selected, setSelected] = useState(''),
    [year, setYear] = useState(() => (latest?.date ?? today()).slice(0, 4)),
    [jump, setJump] = useState(0);
  const night = records.find((n) => n.date === selected) ?? latest;
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    save('theme', dark ? 'dark' : 'light');
  }, [dark]);
  useEffect(() => {
    const back = () => setPage(route());
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);
  function go(p: Page) {
    if (route() !== p) history.pushState(null, '', href(p));
    setPage(p);
    window.scrollTo(0, 0);
  }
  function select(n: SleepRecord, external = true) {
    if (page !== 'home') go('home');
    setSelected(n.date);
    setYear(n.date.slice(0, 4));
    if (external) setJump((j) => j + 1);
    requestAnimationFrame(() => {
      const card = document.getElementById('hypnogram');
      card?.scrollIntoView({
        block: 'center',
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
      });
      if (card && !matchMedia('(prefers-reduced-motion: reduce)').matches)
        card.animate(
          [
            { outline: '2px solid var(--color-accent)' },
            { outline: '2px solid transparent' },
          ],
          { duration: 1200 }
        );
    });
  }
  return (
    <div className="app-shell">
      <Header
        page={page}
        go={go}
        dark={dark}
        toggleTheme={() => setDark(!dark)}
        toggleLocale={toggleLocale}
      />
      <main>
        {isDemoData && banner && (
          <aside className="demo">
            <span aria-hidden="true">◐</span>
            {t(
              '当前展示示例睡眠数据 · 运行 Garmin 同步后将自动切换为你的真实睡眠记录',
              'Showing sample sleep data · Sync Garmin to automatically switch to your personal records'
            )}
            <button
              aria-label={t('关闭提示', 'Dismiss banner')}
              onClick={() => setBanner(false)}
            >
              ×
            </button>
          </aside>
        )}
        {page !== 'home' && (
          <div className="page-title">
            <h1>
              {page === 'stages'
                ? t('睡眠波谱', 'Sleep stages')
                : t('汇总', 'Summary')}
            </h1>
            {records.length > 0 && (
              <span>
                {records.at(-1)?.date} <em>—</em> {latest.date}
              </span>
            )}
          </div>
        )}
        {page === 'home' ? (
          <div className="dashboard">
            <div className="column">
              <StatsCards records={records} />
              <SleepHeatmap
                records={records}
                year={year}
                setYear={setYear}
                select={select}
                selected={night?.date}
              />
              <SleepLog
                key={jump}
                records={records}
                selected={night?.date}
                select={(n) => select(n, false)}
              />
            </div>
            <div className="column">
              <ProfileCard records={records} />
              <HypnogramCard
                night={night}
                historical={!!night && night !== latest}
                clear={() => latest && select(latest)}
              />
              <CircadianCard
                records={records.filter((n) => n.date.startsWith(year))}
              />
              <PersonalBest records={records} select={select} />
              <SleepCalendarWidget
                key={night?.date}
                records={records}
                selected={night?.date}
                select={select}
              />
            </div>
          </div>
        ) : page === 'stages' ? (
          <StagesPage records={records} select={select} />
        ) : (
          <Suspense fallback={<p>{t('加载中…', 'Loading…')}</p>}>
            <SummaryPage records={records} />
          </Suspense>
        )}
      </main>
      <footer className="site-footer">
        &copy; {currentYear} Sleeping Page 1.0
      </footer>
    </div>
  );
}
