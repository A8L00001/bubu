import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const CHROME =
  process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = process.env.OUT_DIR ?? '.artifacts/before';
const PREFIX = process.env.PREFIX ?? 'before';

fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: CHROME, headless: true });

async function captureFlow(width, height, tag, isMobile) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: isMobile ? 2 : 1,
    isMobile,
    hasTouch: isMobile,
    locale: 'zh-CN',
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.error('pageerror:', e.message));

  const shot = async (name) => {
    await page.evaluate(async () => {
      await Promise.race([
        Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))),
        new Promise((r) => setTimeout(r, 500)),
      ]);
    });
    await page.screenshot({ path: `${OUT}/${PREFIX}-${tag}-${name}.png` });
  };

  await page.goto(`${BASE}/#/elder`, { waitUntil: 'networkidle' });
  await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
  await shot('home');

  await page.goto(`${BASE}/#/run/demo-review`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /我准备好了/ }).click();
  await page.waitForTimeout(300);
  await shot('step');

  await page.getByRole('button', { name: /需要帮助/ }).click();
  await page.waitForTimeout(300);
  await shot('help');

  await page.keyboard.press('Escape');
  for (let i = 0; i < 12; i += 1) {
    const finish = page.getByRole('button', { name: '全部完成了' });
    if ((await finish.count()) > 0) {
      await finish.click();
      break;
    }
    await page.getByRole('button', { name: /做完了，下一步/ }).click();
    await page.waitForTimeout(150);
  }
  await page.waitForTimeout(400);
  await shot('done');

  await context.close();
}

await captureFlow(390, 844, '390', true);
await captureFlow(1440, 900, '1440', false);

await browser.close();
console.log('captured to', OUT);
