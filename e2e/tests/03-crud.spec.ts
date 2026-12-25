import { test, expect } from '@playwright/test';
import { USERS, login } from '../support/auth';

test.describe('业务 CRUD 冒烟', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, USERS.admin);
  });

  test('优惠券：新增后可在列表中看到，并可删除', async ({ page }) => {
    const couponName = `E2E 自动化券-${Date.now()}`;

    await page.goto('/marketing/coupon');
    await expect(page.locator('.ant-table-row').first()).toBeVisible();

    // 打开新增弹窗（其余字段已带默认值，只需填写名称）
    await page.getByRole('button', { name: /新增/ }).first().click();
    const modal = page.locator('.ant-modal-content');
    await expect(modal.getByText('新增优惠券')).toBeVisible();
    await modal.getByPlaceholder('如 双旦满减券').fill(couponName);
    await modal.locator('.ant-modal-footer .ant-btn-primary').click();

    // 列表刷新后出现新券
    await expect(page.locator('.ant-modal-content')).toHaveCount(0);
    const row = page.locator('.ant-table-row').filter({ hasText: couponName });
    await expect(row).toBeVisible();

    // 删除刚创建的券
    await row.getByRole('button', { name: '删除' }).click();
    await page.locator('.ant-popconfirm').getByRole('button', { name: /确\s*定/ }).click();
    await expect(row).toHaveCount(0);
  });
});
