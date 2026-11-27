import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = process.env.BASE_URL ?? 'https://bubu-eldercard-ageflleuxxi.qoder.zone';
const CHROME =
  process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = process.env.OUT_DIR ?? '.artifacts/competition';

fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: CHROME, headless: true });

const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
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
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log('captured', name);
};

// 1. 首页（两身份入口）
await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
await shot('01-home');

// 2. 长辈选卡
await page.goto(`${BASE}/#/elder`, { waitUntil: 'networkidle' });
await shot('02-elder-picker');

// 3. 开场
await page.goto(`${BASE}/#/run/demo-review`, { waitUntil: 'networkidle' });
await shot('03-intro');

// 4. 单步执行
await page.getByRole('button', { name: /我准备好了/ }).click();
await page.waitForTimeout(300);
await shot('04-step');

// 5. 三级帮助 L1
await page.getByRole('button', { name: /需要帮助/ }).click();
await page.waitForTimeout(300);
await shot('05-help-l1');

// 6. L2 详细说明
await page.getByRole('button', { name: /给我点提示/ }).click();
await page.waitForTimeout(300);
await shot('06-help-l2');

// 7. L3 联系家人
await page.getByRole('button', { name: /我需要帮助/ }).click();
await page.waitForTimeout(300);
await shot('07-help-l3');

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
await page.waitForTimeout(600);
await shot('08-done');

// 9. 子女卡片列表（含完成记录）
await page.goto(`${BASE}/#/cards`, { waitUntil: 'networkidle' });
await shot('09-cards');

// 10. 分享模板（脱敏预览）
await page.getByRole('button', { name: /分享/ }).first().click();
await page.waitForTimeout(500);
await shot('10-share');

await browser.close();
console.log('done');
