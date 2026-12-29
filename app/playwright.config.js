import { defineConfig, devices } from '@playwright/test';

const LOCAL_URL = 'http://localhost:4199/';
const liveUrl = process.env.SITE_URL?.replace(/\/*$/, '/');

const localSite = {
  command: 'npm run build && npm run preview -- --port 4199 --strictPort',
  url: LOCAL_URL,
  reuseExistingServer: false,
};

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  timeout: 60_000,
  use: { baseURL: liveUrl ?? LOCAL_URL, serviceWorkers: 'block', trace: process.env.CI ? 'retain-on-failure' : 'off' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: liveUrl ? undefined : localSite,
});
