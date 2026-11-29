import type { MouseEvent } from 'react';
import { useText } from '@core/locale';
import type { Page } from '@core/types';
export const href = (page: Page) =>
  import.meta.env.BASE_URL + (page === 'home' ? '' : page);
export default function Header({
  page,
  go,
  dark,
  toggleTheme,
  toggleLocale,
}: {
  page: Page;
  go: (p: Page) => void;
  dark: boolean;
  toggleTheme: () => void;
  toggleLocale: () => void;
}) {
  const t = useText();
  const themeLabel = dark
    ? t('切换浅色模式', 'Switch to light mode')
    : t('切换深色模式', 'Switch to dark mode');
  function navigate(e: MouseEvent, p: Page) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    go(p);
  }
  const labels = {
    home: t('首页', 'Home'),
    stages: t('睡眠波谱', 'Stages'),
    summary: t('汇总', 'Summary'),
  };
  return (
    <header>
      <div className="header-inner">
        <a
          className="brand"
          href={href('home')}
          onClick={(e) => navigate(e, 'home')}
        >
          <img src={import.meta.env.BASE_URL + 'favicon.svg'} alt="" />
          SLEEPING<span className="text-[var(--color-stage-rem)]">.</span>PAGE
        </a>
        <nav>
          {(['home', 'stages', 'summary'] as const).map((p) => (
            <a
              key={p}
              aria-current={p === page ? 'page' : undefined}
              href={href(p)}
              onClick={(e) => navigate(e, p)}
            >
              {labels[p]}
            </a>
          ))}
          <a
            href={`https://github.com/HosakaSu/sleeping_page/blob/HEAD/${t('README-CN.md', 'README.md')}`}
          >
            {t('关于', 'About')}
          </a>
        </nav>
        <div className="tools">
          <button
            aria-label={themeLabel}
            title={themeLabel}
            onClick={toggleTheme}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d={
                  dark
                    ? 'M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z'
                    : 'M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z'
                }
              />
            </svg>
          </button>
          <button onClick={toggleLocale}>{t('EN', '中')}</button>
          <a
            href="https://github.com/HosakaSu/sleeping_page"
            aria-label="GitHub"
          >
            <svg
              viewBox="0 0 24 24"
              width="18"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M12 .8a11.3 11.3 0 0 0-3.58 22.02c.56.1.77-.24.77-.54v-2.1c-3.14.68-3.8-1.33-3.8-1.33-.51-1.3-1.25-1.65-1.25-1.65-1.03-.7.08-.69.08-.69 1.14.08 1.74 1.17 1.74 1.17 1.01 1.73 2.65 1.23 3.3.94.1-.73.4-1.23.72-1.51-2.51-.28-5.15-1.26-5.15-5.6 0-1.24.44-2.25 1.16-3.04-.12-.28-.5-1.44.11-3 0 0 .95-.3 3.1 1.16a10.8 10.8 0 0 1 5.65 0c2.16-1.46 3.1-1.16 3.1-1.16.61 1.56.23 2.72.11 3 .72.79 1.16 1.8 1.16 3.05 0 4.35-2.65 5.3-5.18 5.59.41.35.77 1.03.77 2.09v3.08c0 .3.2.65.78.54A11.3 11.3 0 0 0 12 .8Z" />
            </svg>
          </a>
        </div>
      </div>
    </header>
  );
}
