import { fileURLToPath, URL } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';
import { contentSecurityPolicy } from '../main/csp.js';

export default defineConfig(({ command }) => ({
  base: './',
  plugins: [
    vue(),
    ...(command === 'build'
      ? [{
          name: 'marina-csp',
          transformIndexHtml(html: string) {
            const policy = contentSecurityPolicy();
            return html.replace('</head>', `    <meta http-equiv="Content-Security-Policy" content="${policy}" />\n  </head>`);
          },
        }]
      : []),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
  },
}));
