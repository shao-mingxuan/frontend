import {
  launchBrowser,
  loginAdmin,
  outputDir,
  saveJson,
  timestamp,
  toBool,
} from './lib/browser.mjs';

/** 可抓取的后台列表页 */
export const ADMIN_DATASETS = {
  products: { path: '/product/list', label: '商品列表' },
  orders: { path: '/trade/order', label: '订单列表' },
  members: { path: '/member/list', label: '会员列表' },
};

/** 读取当前页表格：表头 + 每行单元格文本 */
async function readTable(page) {
  return page.evaluate(() => {
    const headerEls = Array.from(document.querySelectorAll('.ant-table-thead th'));
    const headers = headerEls.map((th, i) => {
      const text = (th.innerText || '').replace(/\s+/g, ' ').trim();
      return text || `列${i + 1}`;
    });
    const rowEls = Array.from(document.querySelectorAll('.ant-table-tbody tr.ant-table-row'));
    const rows = rowEls.map((tr) =>
      Array.from(tr.querySelectorAll('td')).map((td) => (td.innerText || '').replace(/\s+/g, ' ').trim())
    );
    const totalText = document.querySelector('.ant-pagination-total-text')?.innerText?.trim() || '';
    return { headers, rows, totalText };
  });
}

/** 抓取某个列表页的全部分页数据 */
async function crawlDataset(page, baseUrl, dataset, { maxPages = 0 } = {}) {
  await page.goto(`${baseUrl}${dataset.path}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.ant-table-tbody', { timeout: 20000 });
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(400);

  let headers = [];
  const records = [];
  let pageNo = 1;
  let totalText = '';

  while (true) {
    const snapshot = await readTable(page);
    if (pageNo === 1) {
      headers = snapshot.headers;
      totalText = snapshot.totalText;
    }
    for (const cells of snapshot.rows) {
      const record = {};
      headers.forEach((header, index) => {
        record[header] = cells[index] ?? '';
      });
      records.push(record);
    }
    console.log(`  [${dataset.label}] 第 ${pageNo} 页抓取 ${snapshot.rows.length} 行`);

    if (maxPages > 0 && pageNo >= maxPages) break;

    const nextButton = page.locator('.ant-pagination-next:not(.ant-pagination-disabled) button');
    if ((await nextButton.count()) === 0) break;

    const responsePromise = page
      .waitForResponse(
        (res) => res.request().method() === 'GET' && /\/api\//.test(res.url()),
        { timeout: 8000 }
      )
      .catch(() => null);
    await nextButton.first().click();
    await responsePromise;
    await page.waitForTimeout(350);
    pageNo += 1;
  }

  return { headers, records, pages: pageNo, totalText };
}

/**
 * 已登录后台的业务数据爬虫
 * 用法：npm run crawl:admin -- --base-url=http://localhost:3000 --datasets=products,orders,members --pages=0
 */
export async function runAdmin(args = {}) {
  const baseUrl = (
    args['base-url'] ||
    process.env.CRAWL_BASE_URL ||
    process.env.E2E_BASE_URL ||
    'http://localhost:3000'
  ).replace(/\/$/, '');
  const username = args.username || process.env.CRAWL_USERNAME || process.env.E2E_USERNAME || 'admin';
  const password = args.password || process.env.CRAWL_PASSWORD || process.env.E2E_PASSWORD || 'admin';
  const headed = toBool(args.headed);
  const maxPages = Number(args.pages || 0) || 0;
  const requested = String(args.datasets || 'products,orders,members')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  const datasets = requested.filter((name) => ADMIN_DATASETS[name]);
  if (datasets.length === 0) {
    throw new Error(`无有效数据集，可选：${Object.keys(ADMIN_DATASETS).join(', ')}`);
  }

  const browser = await launchBrowser({ headed });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN' });
  const page = await context.newPage();

  const results = [];
  try {
    console.log(`登录后台：${baseUrl}（用户：${username}）`);
    await loginAdmin(page, { baseUrl, username, password });

    for (const name of datasets) {
      const dataset = ADMIN_DATASETS[name];
      console.log(`开始抓取：${dataset.label}（${dataset.path}）`);
      const result = await crawlDataset(page, baseUrl, dataset, { maxPages });
      results.push({
        dataset: name,
        label: dataset.label,
        path: dataset.path,
        pages: result.pages,
        paginationText: result.totalText,
        headers: result.headers,
        rows: result.records,
      });
    }
  } finally {
    await browser.close();
  }

  const dir = outputDir();
  const file = saveJson(dir, `admin-data-${timestamp()}.json`, {
    type: 'admin',
    source: baseUrl,
    capturedAt: new Date().toISOString(),
    datasets: results,
  });
  console.log(`抓取完成，共 ${results.reduce((sum, item) => sum + item.rows.length, 0)} 行`);
  console.log(`结果文件：${file}`);
  return file;
}
