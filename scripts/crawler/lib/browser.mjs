import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

/** 解析命令行参数，支持 --key=value 与 --key value 两种写法 */
export function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const raw = argv[i];
    if (!raw.startsWith('--')) continue;
    const index = raw.indexOf('=');
    if (index === -1) {
      const key = raw.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('--')) {
        args[key] = next;
        i += 1;
      } else {
        args[key] = true;
      }
    } else {
      args[raw.slice(2, index)] = raw.slice(index + 1);
    }
  }
  return args;
}

export function toBool(value, defaultValue = false) {
  if (value === undefined) return defaultValue;
  if (typeof value === 'boolean') return value;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
}

/** 统一输出目录：项目根目录下 crawler-output/ */
export function outputDir(...segments) {
  const dir = path.resolve(process.cwd(), 'crawler-output', ...segments);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function timestamp() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return [
    now.getFullYear(),
    pad(now.getMonth() + 1),
    pad(now.getDate()),
    '-',
    pad(now.getHours()),
    pad(now.getMinutes()),
    pad(now.getSeconds()),
  ].join('');
}

export function saveJson(dir, filename, data) {
  const file = path.join(dir, filename);
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
  return file;
}

export async function launchBrowser({ headed = false } = {}) {
  return chromium.launch({ headless: !headed });
}

/** 通过登录页登录后台，供需要登录态的爬虫复用 */
export async function loginAdmin(page, { baseUrl, username = 'admin', password = 'admin' }) {
  await page.goto(`${baseUrl}/login`, { waitUntil: 'domcontentloaded' });
  await page.getByPlaceholder(/用户名/).fill(username);
  await page.getByPlaceholder(/密码/).fill(password);
  await page.getByRole('button', { name: /登\s*录/ }).click();
  await page.waitForURL('**/dashboard', { timeout: 20000 });
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
}
