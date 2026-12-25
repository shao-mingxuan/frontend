import path from 'node:path';
import {
  launchBrowser,
  outputDir,
  saveJson,
  timestamp,
  toBool,
} from './lib/browser.mjs';

/** 读取 robots.txt，简单解析 User-agent: * 下的 Disallow 规则 */
async function loadDisallowRules(request, origin) {
  try {
    const res = await request.get(`${origin}/robots.txt`, { failOnStatusCode: false, timeout: 5000 });
    if (!res.ok()) return [];
    const text = await res.text();
    const rules = [];
    let applies = false;
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.replace(/#.*$/, '').trim();
      if (/^user-agent:/i.test(trimmed)) {
        applies = trimmed.split(':')[1].trim() === '*';
      } else if (applies && /^disallow:/i.test(trimmed)) {
        const rule = trimmed.split(':').slice(1).join(':').trim();
        if (rule) rules.push(rule);
      }
    }
    return rules;
  } catch {
    return [];
  }
}

function isAllowed(url, rules) {
  try {
    const { pathname } = new URL(url);
    return !rules.some((rule) => pathname.startsWith(rule));
  } catch {
    return false;
  }
}

function safeFileName(value) {
  return value.replace(/[^a-zA-Z0-9-_]/g, '_').slice(0, 80);
}

/** 提取页面结构化信息 */
async function extractPage(page) {
  return page.evaluate(() => {
    const meta = (name) =>
      document.querySelector(`meta[name="${name}"], meta[property="${name}"]`)?.getAttribute('content') || '';
    const uniq = (list) => Array.from(new Set(list));
    return {
      title: document.title.trim(),
      description: meta('description'),
      keywords: meta('keywords'),
      canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') || '',
      h1: uniq(Array.from(document.querySelectorAll('h1')).map((el) => el.innerText.trim()).filter(Boolean)),
      h2: uniq(Array.from(document.querySelectorAll('h2')).map((el) => el.innerText.trim()).filter(Boolean)),
      text: (document.body?.innerText || '').replace(/\r/g, '').trim().slice(0, 5000),
      links: uniq(
        Array.from(document.querySelectorAll('a[href]'))
          .map((a) => a.href)
          .filter((href) => /^https?:\/\//i.test(href))
      ),
    };
  });
}

/**
 * 通用网页爬虫：支持同源多页抓取（--depth）、页数上限（--max-pages）、截图
 * 用法：npm run crawl -- --mode=page --url=https://example.com --depth=1 --max-pages=5
 */
export async function runPage(args = {}) {
  const startUrl = args.url || process.env.CRAWL_URL;
  if (!startUrl) {
    throw new Error('缺少 --url 参数，例如：--url=https://example.com');
  }

  const start = new URL(startUrl);
  const depth = Math.max(0, Number(args.depth || 0) || 0);
  const maxPages = Math.max(1, Number(args['max-pages'] || 10) || 10);
  const sameOriginOnly = toBool(args['same-origin'], true);
  const takeScreenshot = toBool(args.screenshot, true);
  const headed = toBool(args.headed);

  const browser = await launchBrowser({ headed });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN' });
  const rules = await loadDisallowRules(context.request, start.origin);
  const shotDir = outputDir('screenshots');

  const queue = [{ url: start.href, depth: 0 }];
  const visited = new Set();
  const results = [];
  const page = await context.newPage();

  try {
    while (queue.length > 0 && results.length < maxPages) {
      const { url, depth: currentDepth } = queue.shift();
      if (visited.has(url) || !isAllowed(url, rules)) continue;
      visited.add(url);

      console.log(`[${results.length + 1}/${maxPages}] 抓取 ${url}`);
      try {
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
        const data = await extractPage(page);

        let screenshot = '';
        if (takeScreenshot) {
          const name = `${safeFileName(new URL(url).hostname)}-${results.length + 1}-${timestamp()}.png`;
          const target = path.join(shotDir, name);
          await page.screenshot({ path: target, fullPage: true });
          screenshot = target;
        }

        results.push({ url, depth: currentDepth, ...data, screenshot });

        if (currentDepth < depth) {
          for (const link of data.links) {
            const linkUrl = new URL(link);
            if (!/^https?:$/.test(linkUrl.protocol)) continue;
            if (sameOriginOnly && linkUrl.origin !== start.origin) continue;
            linkUrl.hash = '';
            const normalized = linkUrl.href;
            if (!visited.has(normalized) && isAllowed(normalized, rules)) {
              queue.push({ url: normalized, depth: currentDepth + 1 });
            }
          }
        }
      } catch (error) {
        console.warn(`抓取失败：${url} -> ${error.message}`);
      }
    }
  } finally {
    await browser.close();
  }

  const dir = outputDir();
  const file = saveJson(dir, `page-${safeFileName(start.hostname)}-${timestamp()}.json`, {
    type: 'page',
    startUrl: start.href,
    depth,
    maxPages,
    capturedAt: new Date().toISOString(),
    pageCount: results.length,
    pages: results,
  });
  console.log(`抓取完成，共 ${results.length} 个页面`);
  console.log(`结果文件：${file}`);
  return file;
}
