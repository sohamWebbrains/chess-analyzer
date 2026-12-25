import { defineConfig, devices } from '@playwright/test';

const url = 'http://localhost:4199';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  timeout: 60_000,
  use: { baseURL: url, serviceWorkers: 'block' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run build && npm run preview -- --port 4199 --strictPort',
    url,
    reuseExistingServer: false,
  },
});
