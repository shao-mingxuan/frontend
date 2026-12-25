import { expect, Page } from '@playwright/test';

export interface Credentials {
  username: string;
  password: string;
}

export const USERS: Record<'admin' | 'editor' | 'viewer', Credentials> = {
  admin: {
    username: process.env.E2E_USERNAME || 'admin',
    password: process.env.E2E_PASSWORD || 'admin',
  },
  editor: {
    username: process.env.E2E_EDITOR_USERNAME || 'editor01',
    password: process.env.E2E_EDITOR_PASSWORD || '123456',
  },
  viewer: {
    username: process.env.E2E_VIEWER_USERNAME || 'viewer01',
    password: process.env.E2E_VIEWER_PASSWORD || '123456',
  },
};

/** 通过登录页完成登录，等待进入工作台 */
export async function login(page: Page, credentials: Credentials = USERS.admin): Promise<void> {
  await page.goto('/login');
  await expect(page.getByPlaceholder(/用户名/)).toBeVisible();
  await page.getByPlaceholder(/用户名/).fill(credentials.username);
  await page.getByPlaceholder(/密码/).fill(credentials.password);
  await page.getByRole('button', { name: /登\s*录/ }).click();
  await page.waitForURL('**/dashboard', { timeout: 20_000 });
  await expect(page.locator('.ant-layout-sider')).toBeVisible();
}

/** 打开右上角用户菜单并退出登录 */
export async function logout(page: Page): Promise<void> {
  await page.locator('header .ant-avatar').click();
  await page.getByText('退出登录', { exact: true }).click();
  await page.waitForURL('**/login', { timeout: 15_000 });
}
