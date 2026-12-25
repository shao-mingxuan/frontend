import { parseArgs } from './lib/browser.mjs';
import { runAdmin, ADMIN_DATASETS } from './admin.mjs';
import { runPage } from './page.mjs';

const HELP = `
Playwright 爬虫 CLI

用法：
  npm run crawl -- --mode=page --url=https://example.com [--depth=1] [--max-pages=5] [--screenshot=true] [--headed]
  npm run crawl:admin -- [--base-url=http://localhost:3000] [--datasets=products,orders,members] [--pages=0] [--headed]
  npm run crawl -- --mode=admin ...（同上）

参数：
  --mode            抓取模式：page（通用网页，默认）| admin（登录后台抓取业务列表）
  --url             通用模式起始 URL
  --depth           通用模式同源抓取深度，默认 0（只抓当前页）
  --max-pages       通用模式最多抓取页数，默认 10
  --same-origin     是否仅抓同源链接，默认 true
  --screenshot      是否保存整页截图，默认 true
  --base-url        后台地址，默认 CRAWL_BASE_URL / E2E_BASE_URL / http://localhost:3000
  --username/--password  后台登录账号，默认 admin / admin
  --datasets        后台抓取数据集（${Object.keys(ADMIN_DATASETS).join(', ')}）
  --pages           后台抓取的最大分页数，0 表示全部，默认 0
  --headed          显示浏览器窗口，默认无头模式

环境变量：
  CRAWL_BASE_URL、CRAWL_USERNAME、CRAWL_PASSWORD、CRAWL_URL

输出：crawler-output/*.json（截图位于 crawler-output/screenshots/）
`;

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(HELP);
    return;
  }
  const mode = args.mode || 'page';
  if (mode === 'admin') {
    await runAdmin(args);
  } else if (mode === 'page') {
    await runPage(args);
  } else {
    console.error(`未知模式：${mode}`);
    console.log(HELP);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
