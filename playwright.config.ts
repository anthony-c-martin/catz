import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4173/catz/';

export default defineConfig({
  testDir: 'tests',
  use: {
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: baseURL,
  },
});
