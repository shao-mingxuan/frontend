import { test, expect } from '@playwright/test';
import { USERS, login, logout } from '../support/auth';

test.describe('认证与权限', () => {
  test('未登录访问后台会跳转到登录页', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByPlaceholder(/用户名/)).toBeVisible();
  });

  test('错误密码无法登录', async ({ page }) => {
    await page.goto('/login');
    await page.getByPlaceholder(/用户名/).fill(USERS.admin.username);
    await page.getByPlaceholder(/密码/).fill('wrong-password');
    const loginResponse = page.waitForResponse(
      (res) => res.url().includes('/auth/login') && res.request().method() === 'POST'
    );
    await page.getByRole('button', { name: /登\s*录/ }).click();
    const response = await loginResponse;
    // 后端业务码 401 仍返回 HTTP 200（页面因 401 会刷新回登录页，响应体可能已不可读）
    expect(response.status()).toBe(200);

    // 登录失败后仍停留在登录页且不写入 token
    await page.waitForTimeout(500);
    expect(new URL(page.url()).pathname).toBe('/login');
    expect(await page.evaluate(() => localStorage.getItem('admin_token'))).toBeNull();
  });

  test('管理员登录进入工作台并保持登录态', async ({ page }) => {
    await login(page, USERS.admin);

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByText('今日订单', { exact: true })).toBeVisible();
    await expect(page.getByText('今日销售额', { exact: true })).toBeVisible();
    await expect(page.locator('.ant-layout-sider')).toContainText('系统管理');

    expect(await page.evaluate(() => localStorage.getItem('admin_token'))).toBeTruthy();

    // 刷新后仍保持登录
    await page.reload();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByText('今日订单', { exact: true })).toBeVisible();
  });

  test('退出登录后清除登录态', async ({ page }) => {
    await login(page, USERS.admin);
    await logout(page);

    await expect(page).toHaveURL(/\/login$/);
    expect(await page.evaluate(() => localStorage.getItem('admin_token'))).toBeNull();
  });

  test('编辑角色无法进入角色管理（403）', async ({ page }) => {
    await login(page, USERS.editor);

    await page.goto('/system/role');
    await expect(page).toHaveURL(/\/403$/);

    // 有权限的模块仍可正常访问
    await page.goto('/content');
    await expect(page).toHaveURL(/\/content$/);
    await expect(page.locator('.ant-table-row').first()).toBeVisible();
  });

  test('查看者角色只读：无写操作入口，无权限页面跳转 403', async ({ page }) => {
    await login(page, USERS.viewer);

    // 查看者有订单查看权限，但不应出现新增按钮
    await page.goto('/trade/order');
    await expect(page.locator('.ant-table-row').first()).toBeVisible();
    await expect(page.getByRole('button', { name: /新增/ })).toHaveCount(0);

    // 无权限模块跳转 403
    await page.goto('/marketing/coupon');
    await expect(page).toHaveURL(/\/403$/);
  });
});
