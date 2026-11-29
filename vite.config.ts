import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import yaml from '@modyfi/vite-plugin-yaml';
import svgr from 'vite-plugin-svgr';
const prefix = (process.env.PATH_PREFIX || '').replace(/^\/+|\/+$/g, '');
export default defineConfig({
  envDir: false,
  base: prefix ? `/${prefix}/` : '/',
  plugins: [
    {
      name: 'pages-redirect',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: '404.html',
          source: `<!doctype html><meta charset="utf-8"><script>sessionStorage.setItem('redirect',location.pathname+location.search+location.hash);location.replace(${JSON.stringify(prefix ? '/' + prefix + '/' : '/')})</script>`,
        });
      },
    },
    react(),
    tailwind(),
    yaml(),
    svgr({
      svgrOptions: { plugins: ['@svgr/plugin-svgo', '@svgr/plugin-jsx'] },
    }),
  ],
  resolve: {
    alias: Object.fromEntries(
      Object.entries({
        '@': 'src',
        '@config': 'config.yml',
        '@core': 'src/core',
        '@themes': 'src/themes',
        '@assets': 'assets',
      }).map(([key, p]) => [key, path.resolve(import.meta.dirname, p)])
    ),
  },
});
