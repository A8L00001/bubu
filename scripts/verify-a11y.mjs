import { chromium } from 'playwright-core';

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const CHROME =
  process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const errors = [];
const notes = [];

// ---- 对比度（WCAG 2.x 相对亮度） ----
function channel(c) {
  c = c / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
function lum(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (
    0.2126 * channel((n >> 16) & 255) +
    0.7152 * channel((n >> 8) & 255) +
    0.0722 * channel(n & 255)
  );
}
function mix(fg, alpha, bg) {
  const f = parseInt(fg.slice(1), 16);
  const b = parseInt(bg.slice(1), 16);
  const c = (sh) =>
    Math.round(alpha * ((f >> sh) & 255) + (1 - alpha) * ((b >> sh) & 255));
  return `#${((c(16) << 16) | (c(8) << 8) | c(0)).toString(16).padStart(6, '0')}`;
}
function ratio(fg, bg) {
  const a = lum(fg);
  const b = lum(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
const PAIRS = [
  ['正文 ink / paper', '#2B2A26', '#FAF6EE', 4.5],
  ['正文 ink / surface', '#2B2A26', '#FFFDF8', 4.5],
  ['辅助 muted / paper', '#5C5A50', '#FAF6EE', 4.5],
  ['辅助 muted / surface', '#5C5A50', '#FFFDF8', 4.5],
  ['白 / 绿按钮', '#FFFFFF', '#3F6B50', 4.5],
  ['白90% / 绿按钮', mix('#FFFFFF', 0.9, '#3F6B50'), '#3F6B50', 4.5],
  ['深绿 / 浅绿', '#31543F', '#EAF1E7', 4.5],
  ['amber / amber-soft', '#7A5314', '#FBF0DD', 4.5],
  ['amber / paper', '#7A5314', '#FAF6EE', 4.5],
  ['rose / surface', '#8F3B32', '#FFFDF8', 4.5],
  ['white / green-deep', '#FFFFFF', '#31543F', 4.5],
  ['ink80 / 信任条白底', mix('#2B2A26', 0.8, '#FFFDF8'), '#FFFDF8', 4.5],
];
for (const [name, fg, bg, min] of PAIRS) {
  const r = ratio(fg, bg);
  const line = `${name}: ${r.toFixed(2)}:1`;
  if (r < min) errors.push(`对比度不足 ${line}（要求 ≥ ${min}:1）`);
  else notes.push(line);
}

// ---- 浏览器行为检查 ----
const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  locale: 'zh-CN',
});
const page = await context.newPage();

// 键盘焦点环
await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
await page.keyboard.press('Tab');
const focusRing = await page.evaluate(() => {
  const el = document.activeElement;
  if (!el) return { ok: false, reason: 'no focusable element' };
  const style = getComputedStyle(el);
  return {
    tag: el.tagName,
    outline: style.outlineStyle,
    ringWidth: style.boxShadow || style.outlineWidth,
    hasRing: style.outlineStyle !== 'none' || /ring/.test(el.className),
  };
});
notes.push(
  `Tab 焦点元素: ${focusRing.tag} outline=${focusRing.outline} class 含 ring=${focusRing.hasRing}`,
);
if (!focusRing.hasRing && focusRing.outline === 'none') {
  errors.push('Tab 焦点没有可见焦点环');
}

// 触控热区与 progressbar 语义（长辈端步骤页）
await page.goto(`${BASE}/#/elder`, { waitUntil: 'networkidle' });
await page.goto(`${BASE}/#/run/demo-review`, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /我准备好了/ }).click();
await page.waitForTimeout(200);
const stepChecks = await page.evaluate(() => {
  const out = { progressbars: 0, badTargets: [], headingSize: 0, bodyCopy: 0 };
  const headings = Array.from(document.querySelectorAll('h1'));
  if (headings[0]) out.headingSize = parseFloat(getComputedStyle(headings[0]).fontSize);
  const copy = Array.from(document.querySelectorAll('.elder-copy')).map(
    (el) => parseFloat(getComputedStyle(el).fontSize),
  );
  out.bodyCopy = copy.length === 0 ? 0 : Math.min(...copy);
  out.progressbars = document.querySelectorAll('[role="progressbar"]').length;
  for (const el of document.querySelectorAll('button, a')) {
    const r = el.getBoundingClientRect();
    if (r.height > 0 && (r.height < 44 || r.width < 44)) {
      out.badTargets.push(`${el.textContent?.trim().slice(0, 12)} ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
  }
  return out;
});
notes.push(
  `步骤页: progressbar×${stepChecks.progressbars}, 标题 ${stepChecks.headingSize}px, 提示正文 ${stepChecks.bodyCopy}px`,
);
if (stepChecks.headingSize < 36) errors.push(`步骤标题不足 36px: ${stepChecks.headingSize}px`);
if (stepChecks.bodyCopy < 21) errors.push(`步骤提示正文不足 21px: ${stepChecks.bodyCopy}px`);
if (stepChecks.progressbars === 0) errors.push('缺少 progressbar 语义');
if (stepChecks.badTargets.length > 0) {
  errors.push(`触控热区 <44px: ${stepChecks.badTargets.join('；')}`);
}

// reduced-motion：完成页对勾静态可见、首页演示默认停在第 2 步且可手动翻页
const reducedContext = await browser.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  locale: 'zh-CN',
  reducedMotion: 'reduce',
});
const reducedPage = await reducedContext.newPage();
await reducedPage.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
const demoState = await reducedPage.evaluate(() => {
  const el = document.querySelector('[aria-label^="长辈模式"]');
  return el ? el.getAttribute('aria-label')?.slice(0, 30) : 'missing';
});
const demoControls = await reducedPage.getByRole('button', { name: /查看(上|下)一步示例/ }).count();
notes.push(`reduced-motion 首页演示（默认第 2 步，无自动轮播）: ${demoState}`);
notes.push(`reduced-motion 首页演示手动控件: ${demoControls} 个`);
await reducedPage.goto(`${BASE}/#/run/demo-review/step/1`, { waitUntil: 'networkidle' });
for (let i = 0; i < 12; i += 1) {
  const finish = reducedPage.getByRole('button', { name: '全部完成了' });
  if ((await finish.count()) > 0) {
    await finish.click();
    break;
  }
  await reducedPage.getByRole('button', { name: /做完了，下一步/ }).click();
  await reducedPage.waitForTimeout(120);
}
await reducedPage.waitForTimeout(150);
const checkVisible = await reducedPage.evaluate(() => {
  const path = document.querySelector('.done-check path');
  if (!path) return 'missing';
  const computed = getComputedStyle(path);
  const box = document.querySelector('.done-check').getBoundingClientRect();
  return `dashoffset=${computed.strokeDashoffset}, size=${Math.round(box.width)}`;
});
notes.push(`reduced-motion 完成页对勾: ${checkVisible}`);

await browser.close();

console.log('--- 对比度 ---');
for (const note of notes) console.log(`· ${note}`);
if (errors.length > 0) {
  console.error(`\n发现 ${errors.length} 个问题：`);
  for (const error of errors) console.error(`✗ ${error}`);
  process.exit(1);
}
console.log('\n✓ 无障碍检查通过');
