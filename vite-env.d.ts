/// <reference types="vite/client" />
/// <reference types="vite-plugin-svgr/client" />
declare module '@config' {
  const config: {
    athlete: string;
    title: string;
    avatar: string;
    locale: 'zh' | 'en';
    theme: 'dark' | 'light';
    use_demo_when_empty?: boolean;
    goals: {
      yearly_hours: number;
      monthly_hours: number;
      weekly_hours: number;
      daily_hours: number;
      target_score: number;
      target_bedtime: string;
      target_wake_time: string;
    };
  };
  export default config;
}
