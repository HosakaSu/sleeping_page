import { createContext, use } from 'react';
export const LocaleContext = createContext<'zh' | 'en'>('zh');
export function useText() {
  const zh = use(LocaleContext) === 'zh';
  return (cn: string, en: string) => (zh ? cn : en);
}
