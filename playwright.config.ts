import { defineConfig } from '@playwright/test'
// Playwright sets FORCE_COLOR in each worker and preview process.
delete process.env.NO_COLOR
const external = process.env.TRACKER_URL
const baseURL = external || 'http://127.0.0.1:4197/pimsleur-tracker/'
export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.ts',
  workers: 2,
  forbidOnly: true,
  reporter: 'list',
  timeout: 30000,
  use: { baseURL, locale: 'en-US', screenshot: 'only-on-failure' },
  ...(external
    ? {}
    : {
        webServer: {
          command: 'npm run preview -- --host 127.0.0.1 --port 4197 --strictPort',
          url: baseURL,
          timeout: 15000,
        },
      }),
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
    ...(process.env.TRACKER_EDGE === '1'
      ? [{ name: 'edge', use: { browserName: 'chromium' as const, channel: 'msedge' } }]
      : []),
  ],
})
