import { test, expect, Page } from '@playwright/test';
import { USERS, login } from '../support/auth';

interface PageCheck {
  path: string;
  /** 页面上的稳定文案：统计卡标题、卡片标题或表头 */
  marker: string;
  /** 期望至少存在的表格行数 */
  minRows?: number;
}

const PAGES: PageCheck[] = [
  { path: '/dashboard', marker: '今日订单' },
  { path: '/trade/order', marker: '全部订单', minRows: 1 },
  { path: '/trade/logistics', marker: '运单总数', minRows: 1 },
  { path: '/trade/payment', marker: '今日交易额', minRows: 1 },
  { path: '/trade/refund', marker: '退款单总数', minRows: 1 },
  { path: '/product/list', marker: '商品总数', minRows: 1 },
  { path: '/product/category', marker: '商品分类树', minRows: 1 },
  { path: '/member/list', marker: '会员总数', minRows: 1 },
  { path: '/member/level', marker: '等级配置', minRows: 1 },
  { path: '/marketing/coupon', marker: '优惠券总数', minRows: 1 },
  { path: '/marketing/promotion', marker: '活动总数', minRows: 1 },
  { path: '/content', marker: '标题', minRows: 1 },
  { path: '/user/list', marker: '用户名', minRows: 1 },
  { path: '/system/role', marker: '角色列表', minRows: 1 },
  { path: '/system/permission', marker: '权限码', minRows: 1 },
  { path: '/system/dict', marker: '字典项', minRows: 1 },
  { path: '/system/dept', marker: '部门名称', minRows: 1 },
  { path: '/system/menu', marker: '菜单名称', minRows: 1 },
  { path: '/log/operation', marker: '操作日志', minRows: 1 },
  { path: '/log/login', marker: '登录日志', minRows: 1 },
  { path: '/settings', marker: '保存设置' },
  { path: '/user/profile', marker: '个人信息' },
];

async function visit(page: Page, check: PageCheck): Promise<void> {
  await page.goto(check.path, { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(new RegExp(`${check.path.replace(/\//g, '\\/')}$`));
  await expect(page.getByText(check.marker, { exact: false }).first()).toBeVisible();
  if (check.minRows) {
    await expect
      .poll(async () => page.locator('.ant-table-row').count(), { timeout: 15_000 })
      .toBeGreaterThanOrEqual(check.minRows);
  }
}

test.describe('核心页面巡检', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, USERS.admin);
  });

  for (const check of PAGES) {
    test(`页面可用：${check.path}`, async ({ page }) => {
      await visit(page, check);
    });
  }
});
