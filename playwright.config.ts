import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright 配置
 *
 * 本地运行：先启动后端（fast-backend）和前端 dev server，再执行 npm run test:e2e
 * 测试已部署环境：E2E_BASE_URL=https://<your-app>.vercel.app npm run test:e2e
 */
const baseURL = process.env.E2E_BASE_URL || 'http://localhost:3000';
const isRemote = Boolean(process.env.E2E_BASE_URL);

export default defineConfig({
  testDir: './e2e/tests',
  outputDir: './test-results',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  // 测试会共享同一个后端，串行执行避免互相干扰
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
  ],
  use: {
    baseURL,
    locale: 'zh-CN',
    viewport: { width: 1440, height: 900 },
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  // 仅本地未指定 E2E_BASE_URL 时自动复用/启动前端开发服务
  webServer: isRemote
    ? undefined
    : {
        command: 'npm run dev',
        url: baseURL,
        reuseExistingServer: true,
        timeout: 180_000,
        stdout: 'ignore',
        stderr: 'pipe',
      },
});
