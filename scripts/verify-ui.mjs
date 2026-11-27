import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const contrast = spawnSync(process.execPath, ['scripts/check-contrast.ts'], { encoding: 'utf8' });
if (contrast.status !== 0) {
  console.error(contrast.stdout + contrast.stderr);
  process.exit(1);
}
console.log('verify:contrast 前置检查通过');
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const CHROME =
  process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = '.artifacts';

fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  acceptDownloads: true,
  locale: 'zh-CN',
});
const page = await context.newPage();

const errors = [];
const notes = [];
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(`console: ${message.text()}`);
});

async function checkLayout(name) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    scrollHeight: document.documentElement.scrollHeight,
  }));
  notes.push(`${name}: 视口 ${metrics.innerWidth}px，文档宽 ${metrics.scrollWidth}px，高 ${metrics.scrollHeight}px`);
  if (metrics.scrollWidth > metrics.innerWidth + 1) {
    errors.push(`${name} 出现横向滚动：${metrics.scrollWidth} > ${metrics.innerWidth}`);
  }
}

async function shot(name) {
  await page.evaluate(async () => {
    await Promise.race([
      Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => {}))),
      new Promise((resolve) => setTimeout(resolve, 500)),
    ]);
  });
  await page.screenshot({ path: `${OUT}/${name}.png` });
}

async function expectVisible(locator, label) {
  try {
    await locator.first().waitFor({ state: 'visible', timeout: 5000 });
  } catch {
    errors.push(`未找到或不可见：${label}`);
  }
}

await page.goto(BASE, { waitUntil: 'networkidle' });
await expectVisible(page.getByRole('heading', { name: /这次，我自己来/ }), '首页标题');
await checkLayout('首页');
await shot('m01-home');

const demoLabel = page.locator('[aria-label^="长辈模式"]');
const initialDemo = await demoLabel.getAttribute('aria-label');
await expectVisible(page.getByRole('button', { name: '查看下一步示例' }), '首页示例下一步按钮');
await page.getByRole('button', { name: '查看下一步示例' }).click();
const nextDemo = await demoLabel.getAttribute('aria-label');
if (initialDemo === nextDemo) errors.push('首页示例手动翻页没有切换步骤');
notes.push(`首页示例手动翻页：${initialDemo?.slice(0, 30)} → ${nextDemo?.slice(0, 30)}`);

await page.waitForFunction(
  (prev) => document.querySelector('[aria-label^="长辈模式"]')?.getAttribute('aria-label') !== prev,
  nextDemo,
  { timeout: 9000 },
);
notes.push('首页示例自动轮播：约 5s 后步骤前进');

await page.getByRole('button', { name: '需要帮助', exact: true }).click();
await expectVisible(page.getByText('L1 · 轻提示'), '首页演示帮助 L1');
const helpLabel = await demoLabel.getAttribute('aria-label');
await page.waitForTimeout(6000);
if ((await demoLabel.getAttribute('aria-label')) !== helpLabel) {
  errors.push('帮助面板打开时自动轮播没有暂停');
}
await page.getByRole('button', { name: '还是不清楚' }).click();
await expectVisible(page.getByText('L2 · 详细说明'), '首页演示帮助 L2');
await page.getByRole('button', { name: '联系家人' }).click();
await expectVisible(page.getByText('L3 · 联系家人'), '首页演示帮助 L3');
await expectVisible(page.getByRole('button', { name: '打电话' }), '首页演示 L3 打电话');
await shot('m01b-home-help-l3');
await page.getByRole('button', { name: '返回步骤' }).click();
const resumedLabel = await demoLabel.getAttribute('aria-label');
await page.waitForTimeout(6500);
if ((await demoLabel.getAttribute('aria-label')) !== resumedLabel) {
  errors.push('返回步骤后 8s 内不应恢复自动轮播');
}
await page.waitForFunction(
  (prev) => document.querySelector('[aria-label^="长辈模式"]')?.getAttribute('aria-label') !== prev,
  resumedLabel,
  { timeout: 9000 },
);
notes.push('帮助面板暂停轮播，返回步骤 8s 后恢复');

await page.getByRole('link', { name: /我是子女/ }).click();
await expectVisible(page.getByRole('heading', { name: '行动卡', exact: true }), '行动卡列表');
await checkLayout('行动卡列表');
await shot('m02-cards');

await page.getByRole('button', { name: '进入长辈模式' }).first().click();
await expectVisible(page.getByRole('heading', { name: '独立完成复诊报到' }), '开场页');
await checkLayout('开场页');
const titleSize = await page
  .locator('h1.elder-title')
  .evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
notes.push(`长辈开场标题字号：${titleSize}px`);
if (titleSize < 32) errors.push(`长辈标题字号偏小：${titleSize}px`);

const sizeButton = page.getByRole('button', { name: /字号：/ });
await sizeButton.click();
const enlargedSize = await page
  .locator('h1.elder-title')
  .evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
notes.push(`切换大字号后的标题：${enlargedSize}px`);
if (enlargedSize <= titleSize + 2) errors.push('切换字号后长辈标题没有变大');
await page.reload({ waitUntil: 'networkidle' });
const persistedSize = await page
  .locator('h1.elder-title')
  .evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
notes.push(`刷新后字号保持：${persistedSize}px`);
if (Math.abs(persistedSize - enlargedSize) > 0.5) errors.push('刷新后字号偏好没有保留');
await page.getByRole('button', { name: /字号：/ }).click();
await page.getByRole('button', { name: /字号：/ }).click();
const restoredSize = await page
  .locator('h1.elder-title')
  .evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
notes.push(`循环回标准字号：${restoredSize}px`);

await page.getByRole('button', { name: /字号：/ }).click();
await page.getByRole('button', { name: /字号：/ }).click();
const xlargeSize = await page
  .locator('h1.elder-title')
  .evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
notes.push(`特大字号标题：${xlargeSize}px`);
if (xlargeSize <= enlargedSize + 2) errors.push('特大字号没有继续变大');
await checkLayout('开场页（特大字号）');
await shot('m03a-intro-xlarge');
await page.getByRole('button', { name: /字号：/ }).click();
const primaryHeight = await page
  .getByRole('button', { name: /我准备好了/ })
  .evaluate((element) => element.getBoundingClientRect().height);
notes.push(`开场主按钮高度：${Math.round(primaryHeight)}px`);
if (primaryHeight < 64) errors.push(`开场主按钮高度不足：${primaryHeight}px`);
await shot('m03-intro');

await page.getByRole('button', { name: /我准备好了/ }).click();
await expectVisible(page.getByRole('button', { name: /做完了，下一步/ }), '第 1 步');
await checkLayout('第 1 步');
await shot('m04-step1');

await page.getByRole('button', { name: /字号：/ }).click();
await page.getByRole('button', { name: /字号：/ }).click();
await checkLayout('第 1 步（特大字号）');
const stepTitleSize = await page
  .locator('h1.elder-title')
  .evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
notes.push(`第 1 步特大字号标题：${stepTitleSize}px`);
const nextBox = await page.getByRole('button', { name: /做完了，下一步/ }).boundingBox();
const helpBox = await page.getByRole('button', { name: /需要帮助/ }).boundingBox();
notes.push(
  `特大字号底部操作：下一步底边 ${Math.round((nextBox?.y ?? 0) + (nextBox?.height ?? 0))}px，求助底边 ${Math.round((helpBox?.y ?? 0) + (helpBox?.height ?? 0))}px，视口 844px`,
);
if (!nextBox || !helpBox || nextBox.height < 56 || helpBox.height < 56) {
  errors.push('特大字号下底部操作按钮不可见或高度不足 56px');
}
if ((nextBox?.y ?? 0) + (nextBox?.height ?? 0) > 845) {
  errors.push('特大字号下一步按钮超出屏幕');
}
if ((helpBox?.y ?? 0) + (helpBox?.height ?? 0) > 845) {
  errors.push('特大字号求助按钮超出屏幕');
}
await shot('m04a-step-xlarge');

await page.getByRole('button', { name: /需要帮助/ }).click();
await expectVisible(page.getByText('帮助会一层一层展开'), '特大字号 L1 帮助');
await page.getByRole('button', { name: '给我点提示' }).click();
await expectVisible(page.getByText('再具体一点'), '特大字号 L2 帮助');
await page.getByRole('button', { name: '我需要帮助' }).click();
await expectVisible(page.getByText('可以联系', { exact: true }), '特大字号 L3 帮助');
await checkLayout('帮助 L3（特大字号）');
const xlargeHelpMetrics = await page.getByRole('dialog').evaluate((dialog) => {
  const primary = Array.from(dialog.querySelectorAll('button')).find((button) =>
    button.textContent?.includes('复制求助消息'),
  );
  const back = Array.from(dialog.querySelectorAll('button')).find(
    (button) => button.textContent?.trim() === '回到这一步',
  );
  const rect = (element) => {
    if (!element) return null;
    const box = element.getBoundingClientRect();
    return { bottom: box.bottom, height: box.height };
  };
  const dialogBox = dialog.getBoundingClientRect();
  return {
    dialogHeight: dialogBox.height,
    dialogBottom: dialogBox.bottom,
    primary: rect(primary),
    back: rect(back),
    viewport: window.innerHeight,
  };
});
notes.push(
  `特大字号求助弹层：高 ${Math.round(xlargeHelpMetrics.dialogHeight)}px，底边 ${Math.round(xlargeHelpMetrics.dialogBottom)}px，视口 ${xlargeHelpMetrics.viewport}px`,
);
if (xlargeHelpMetrics.dialogBottom > xlargeHelpMetrics.viewport + 1) {
  errors.push('特大字号求助弹层超出屏幕');
}
if (!xlargeHelpMetrics.primary || xlargeHelpMetrics.primary.height < 44) {
  errors.push('特大字号求助主按钮不可见或高度不足 44px');
}
if (!xlargeHelpMetrics.back || xlargeHelpMetrics.back.height < 44) {
  errors.push('特大字号求助返回按钮不可见或高度不足 44px');
}
await shot('m05a-help-xlarge');

const scrollInfo = await page.getByRole('dialog').evaluate((dialog) => {
  const scroller = Array.from(dialog.querySelectorAll('div')).find((element) => {
    const style = getComputedStyle(element);
    return style.overflowY === 'auto' && element.scrollHeight > element.clientHeight + 1;
  });
  if (!scroller) return null;
  scroller.scrollTop = scroller.scrollHeight;
  return {
    scrollHeight: scroller.scrollHeight,
    clientHeight: scroller.clientHeight,
    footerTop: dialog.lastElementChild?.getBoundingClientRect().top ?? null,
  };
});
if (scrollInfo) {
  await page.waitForTimeout(100);
  const noteBox = await page.getByText(/只包含卡片标题和当前步骤/).boundingBox();
  notes.push(
    `特大字号求助内容可滚动：${scrollInfo.clientHeight}px 可视 / ${scrollInfo.scrollHeight}px 内容；说明底边 ${Math.round((noteBox?.y ?? 0) + (noteBox?.height ?? 0))}px，按钮区顶边 ${Math.round(scrollInfo.footerTop ?? 0)}px`,
  );
  if (
    !noteBox ||
    scrollInfo.footerTop === null ||
    noteBox.y + noteBox.height > scrollInfo.footerTop + 1
  ) {
    errors.push('特大字号求助内容滚动后仍被底部按钮遮挡');
  }
  await shot('m05b-help-xlarge-scrolled');
} else {
  notes.push('特大字号求助内容无需内部滚动');
}

await page.keyboard.press('Escape');
await page.waitForFunction(() => document.querySelector('[role="dialog"]') === null);
const focusAfterEscape = await page.evaluate(() => document.activeElement?.textContent?.trim() ?? '');
notes.push(`求助弹层 Escape 关闭后焦点：${focusAfterEscape}`);
if (!focusAfterEscape.includes('需要帮助')) {
  errors.push(`求助弹层关闭后焦点没有回到触发按钮：${focusAfterEscape || '空'}`);
}

await page.getByRole('button', { name: /字号：/ }).click();

await page.getByRole('button', { name: /需要帮助/ }).click();
await expectVisible(page.getByText('帮助会一层一层展开'), 'L1 帮助');
await checkLayout('帮助 L1');
await shot('m05-help-1');

await page.getByRole('button', { name: '给我点提示' }).click();
await expectVisible(page.getByText('再具体一点'), 'L2 帮助');
await shot('m06-help-2');

await page.getByRole('button', { name: '我需要帮助' }).click();
await expectVisible(page.getByText('可以联系', { exact: true }), 'L3 帮助');
const demoDialLinks = await page.getByRole('link', { name: /给小岚打电话/ }).count();
if (demoDialLinks > 0) errors.push('示例卡仍然生成了真实拨号链接');
await expectVisible(page.getByText(/不会发起真实拨号/), '示例拨号保护提示');
const helpMessage = await page.getByText(/我在做「独立完成复诊报到」/).first().textContent();
notes.push(`求助消息：${helpMessage}`);
if (!helpMessage?.includes('第 1 步')) errors.push('求助消息缺少步骤信息');
if (!(await page.getByText(/不会自动发送/).isVisible())) errors.push('求助消息缺少不自动发送提示');

await page.getByRole('button', { name: '返回上一条提示' }).click();
await expectVisible(page.getByText('再具体一点'), '帮助返回 L2');
await page.getByRole('button', { name: '我需要帮助' }).click();
await expectVisible(page.getByText('可以联系', { exact: true }), '再次进入 L3');
notes.push('三级求助可返回上一级并重新进入');

const helpFooter = await page
  .getByRole('button', { name: '回到这一步' })
  .evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return { bottom: rect.bottom, height: rect.height, viewport: window.innerHeight };
  });
notes.push(
  `帮助 L3 按钮底边：${Math.round(helpFooter.bottom)}px，按钮高：${Math.round(helpFooter.height)}px，视口高：${helpFooter.viewport}px`,
);
if (helpFooter.height < 44) errors.push(`帮助按钮过小：${helpFooter.height}px`);
if (helpFooter.bottom > helpFooter.viewport + 1) {
  errors.push(`帮助按钮超出屏幕底部：${helpFooter.bottom} > ${helpFooter.viewport}`);
}
await shot('m07-help-3');

await page.getByRole('button', { name: '回到这一步' }).click();
await page.getByRole('button', { name: /做完了，下一步/ }).click();
await expectVisible(page.getByText('第 2 步，共 6 步'), '准确的步骤总数');
await page.waitForTimeout(150);

await page.getByRole('button', { name: /先退出/ }).click();
await expectVisible(page.getByText('进度已经保存在这台手机上'), '退出确认');
await page.getByRole('button', { name: '退出到选卡' }).click();
await expectVisible(page.getByText(/上次停在第 2 步/), '选卡页续做状态');
await shot('m08-resume-picker');

await page.getByRole('button', { name: /独立完成复诊报到/ }).first().click();
await expectVisible(page.getByRole('button', { name: /继续做第 2 步/ }), '续做开场');
await expectVisible(page.getByText(/上次停在第 2 步，还剩 5 步/), '续做进度说明');
notes.push('续做状态：成功从第 2 步继续，开场页保留剩余步数说明，步骤页显示总步数');
await shot('m09-resume-intro');
await page.getByRole('button', { name: /继续做第 2 步/ }).click();

for (let attempt = 0; attempt < 12; attempt += 1) {
  const finish = page.getByRole('button', { name: '全部完成了' });
  if ((await finish.count()) > 0) {
    await finish.click();
    break;
  }
  await page.getByRole('button', { name: /做完了，下一步/ }).click();
  await page.waitForTimeout(140);
}

await expectVisible(page.getByRole('heading', { name: /你自己完成了/ }), '完成页');
await checkLayout('完成页');
await expectVisible(page.getByText('你确认完成 6 个步骤'), '完成步骤数');
await expectVisible(page.getByText(/不代表医院业务已实际办结/), '自行确认说明');
await shot('m10-done');

const firstDifficulty = page.getByRole('button', { name: /第 1 步.*出门前/ });
const secondDifficulty = page.getByRole('button', { name: /第 2 步.*导诊台/ });
if ((await firstDifficulty.getAttribute('aria-pressed')) !== 'true') {
  errors.push('使用过帮助的第 1 步没有被预选为困难步骤');
}
if ((await secondDifficulty.getAttribute('aria-pressed')) !== 'false') {
  errors.push('未标记的第 2 步不应预选为困难步骤');
}
await secondDifficulty.click();
if ((await secondDifficulty.getAttribute('aria-pressed')) !== 'true') {
  errors.push('点击后困难步骤没有变化');
}
await page.reload({ waitUntil: 'networkidle' });
const persistedDifficulty = await page
  .getByRole('button', { name: /第 2 步.*导诊台/ })
  .getAttribute('aria-pressed');
notes.push(`刷新后第 2 步困难标记：${persistedDifficulty}`);
if (persistedDifficulty !== 'true') errors.push('刷新后困难步骤记录没有保留');
await page.getByText('哪些步骤遇到了困难？').scrollIntoViewIfNeeded();
await page.waitForTimeout(80);
await shot('m10b-difficulties');

await page.getByRole('button', { name: '挺顺利' }).click();
await page.getByRole('button', { name: '告诉家人' }).click();
await expectVisible(page.getByText(/我完成了「独立完成复诊报到」/), '报平安消息');
await shot('m11-share-done');
await page.getByRole('button', { name: '关闭' }).click();
await page.getByRole('button', { name: '再看一遍这张卡' }).click();
await expectVisible(page.getByRole('button', { name: /我准备好了/ }), '完成页查看任务');
notes.push('完成页可重新查看行动卡');

await page.goto(`${BASE}/#/cards`, { waitUntil: 'networkidle' });
await expectVisible(page.getByText('本机完成 1 次'), '完成记录');
await expectVisible(page.getByText('已完成', { exact: true }), '已完成状态');
await expectVisible(page.getByText('有 2 步遇到困难'), '困难步骤统计');
await page.reload({ waitUntil: 'networkidle' });
await expectVisible(page.getByText('本机完成 1 次'), '刷新后的完成记录');
await checkLayout('行动卡列表（含记录）');
await shot('m12-cards-after');

await page.getByRole('button', { name: '分享行动卡' }).first().click();
await expectVisible(page.getByText('链接中包含的完整内容'), '链接分享预览');
await expectVisible(page.getByLabel('行动卡链接'), '行动卡链接输入框');

await page.getByRole('tab', { name: '文字模板' }).click();
await expectVisible(page.getByText('分享内容预览'), '模板分享');
const preview = await page.locator('#share-panel-text pre').textContent();
for (const forbidden of ['市第一医院', '周三上午', '小岚', '13800000000']) {
  if (preview?.includes(forbidden)) errors.push(`模板泄露了敏感信息：${forbidden}`);
}
if (!preview?.includes('不含医疗建议')) errors.push('模板缺少免责声明');
const previewBox = await page.locator('#share-panel-text pre').evaluate((element) => ({
  scrollHeight: element.scrollHeight,
  clientHeight: element.clientHeight,
}));
notes.push(
  `模板预览文本高：${previewBox.scrollHeight}px，可见高：${previewBox.clientHeight}px`,
);
if (previewBox.scrollHeight > previewBox.clientHeight + 1) {
  errors.push('模板预览仍被截断为内部滚动');
}
if (await page.getByRole('button', { name: '复制模板' }).isEnabled()) {
  errors.push('未勾选确认时复制按钮不应可用');
}
if (await page.getByRole('button', { name: '保存为文件' }).isEnabled()) {
  errors.push('未勾选确认时导出按钮不应可用');
}

await page.getByRole('tab', { name: '手机链接' }).click();
const linkPreview = await page.getByLabel('链接中包含的完整内容').textContent();
for (const forbidden of ['市第一医院', '周三上午', '小岚', '13800000000']) {
  if (linkPreview?.includes(forbidden)) errors.push(`链接预览泄露了敏感信息：${forbidden}`);
}
if (!linkPreview?.includes('独立完成复诊报到')) errors.push('链接预览缺少完整标题');
if (!linkPreview?.includes('在导诊台完成报到')) errors.push('链接预览缺少步骤内容');

await page.getByLabel(/没有真实姓名/).check();
await page.getByLabel(/没有病情/).check();
const copyLinkButton = page.getByRole('button', { name: '复制手机链接' });
if (!(await copyLinkButton.isEnabled())) errors.push('勾选确认后复制链接按钮仍不可用');
const shareUrl = await page.getByLabel('行动卡链接').inputValue();
notes.push(`行动卡链接长度：${shareUrl.length} 字`);
if (!shareUrl.includes('#/import?d=1.')) errors.push(`分享链接格式不正确：${shareUrl.slice(0, 80)}`);
if (shareUrl.length > 6000) errors.push('分享链接超过安全长度');
await shot('m13-share-link');

const receiverContext = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'zh-CN',
});
const receiverPage = await receiverContext.newPage();
receiverPage.on('pageerror', (error) =>
  errors.push(`接收端 pageerror: ${error.message}`),
);
receiverPage.on('console', (message) => {
  if (message.type() === 'error') errors.push(`接收端 console: ${message.text()}`);
});

await receiverPage.goto(`${BASE}/#/import?d=broken`, { waitUntil: 'networkidle' });
await expectVisible(
  receiverPage.getByRole('heading', { name: '这个链接暂时打不开' }),
  '非法分享链接提示',
);
await expectVisible(receiverPage.getByRole('alert'), '非法分享链接原因');

await receiverPage.goto(shareUrl, { waitUntil: 'networkidle' });
await expectVisible(
  receiverPage.getByRole('heading', { name: '独立完成复诊报到' }),
  '接收端导入预览',
);
await expectVisible(receiverPage.getByText(/不会和家人的手机实时同步/), '无实时同步说明');
const importedText = await receiverPage.locator('body').innerText();
for (const forbidden of ['市第一医院', '周三上午', '小岚', '13800000000']) {
  if (importedText.includes(forbidden)) {
    errors.push(`导入预览泄露了敏感信息：${forbidden}`);
  }
}
await receiverPage.screenshot({ path: `${OUT}/m13b-import-preview.png` });

await receiverPage.getByRole('button', { name: /收下，开始/ }).click();
await expectVisible(
  receiverPage.getByRole('button', { name: /我准备好了/ }),
  '接收端长辈开场',
);
await receiverPage.getByRole('button', { name: /我准备好了/ }).click();
await expectVisible(
  receiverPage.getByRole('button', { name: /做完了，下一步/ }),
  '接收端第 1 步',
);
await receiverPage.getByRole('button', { name: /做完了，下一步/ }).click();
await expectVisible(receiverPage.getByText('第 2 步，共 6 步'), '接收端独立进度');
await receiverPage.reload({ waitUntil: 'networkidle' });
await expectVisible(receiverPage.getByText('第 2 步，共 6 步'), '接收端刷新后进度');
await receiverPage.screenshot({ path: `${OUT}/m13c-import-step2.png` });
notes.push('接收端：非法链接有提示，导入成功，进度独立保存在接收手机');
await receiverContext.close();

await page.getByRole('tab', { name: '文字模板' }).click();
await expectVisible(page.getByText('分享内容预览'), '返回文字模板');
const copyButton = page.getByRole('button', { name: '复制模板' });
const exportButton = page.getByRole('button', { name: '保存为文件' });
if (!(await copyButton.isEnabled())) errors.push('勾选确认后复制按钮仍不可用');
if (!(await exportButton.isEnabled())) errors.push('勾选确认后导出按钮仍不可用');
await shot('m13-share-template');

const [download] = await Promise.all([
  page.waitForEvent('download'),
  exportButton.click(),
]);
const downloadedPath = await download.path();
const downloadedName = download.suggestedFilename();
notes.push(`导出文件：${downloadedName}`);
if (!downloadedName?.endsWith('.txt')) errors.push('导出文件名不是文本文件');
if (!downloadedPath) {
  errors.push('导出文件没有成功保存');
} else {
  const exported = fs.readFileSync(downloadedPath, 'utf8');
  for (const forbidden of ['市第一医院', '周三上午', '小岚', '13800000000']) {
    if (exported.includes(forbidden)) errors.push(`导出文件泄露了敏感信息：${forbidden}`);
  }
  if (!exported.includes('不含医疗建议')) errors.push('导出文件缺少免责声明');
  notes.push(`导出文本长度：${exported.length} 字`);
}
await page.getByRole('button', { name: '关闭' }).click();

await page.getByRole('button', { name: '新建行动卡' }).click();
await expectVisible(page.getByRole('heading', { name: '新建行动卡' }), '新建页');
await checkLayout('新建行动卡');
await shot('m14-new-card');

await page.getByRole('button', { name: '保存卡片' }).click();
await expectVisible(page.getByText('给这张行动卡起个名字吧。'), '校验错误');
await page.waitForTimeout(80);
const focusedId = await page.evaluate(() => document.activeElement?.id);
notes.push(`校验后焦点：${focusedId}`);
if (focusedId !== 'card-title') errors.push(`校验后应聚焦标题，实际为 ${focusedId}`);

await page.getByLabel('卡片名称').fill('去银行取号');
await page.getByRole('button', { name: '收起', exact: true }).click();
await page.waitForTimeout(80);
if (await page.getByLabel('这一步做什么').isVisible()) {
  errors.push('手机端步骤折叠后仍显示编辑内容');
}
await shot('m14a-step-collapsed');
notes.push('手机端步骤编辑可折叠，减少滚动');
await page.getByRole('button', { name: '展开', exact: true }).click();
await page.getByLabel('这一步做什么').fill('在取号机取号');
await page.getByRole('button', { name: '再添加一步' }).click();
await page.getByLabel('这一步做什么').nth(1).fill('把号码单交给窗口');

await page.waitForFunction(() =>
  window.sessionStorage.getItem('zcwl.cardDraft.v1.new')?.includes('去银行取号'),
);
await page.reload({ waitUntil: 'networkidle' });
await expectVisible(page.getByText(/已恢复上次没保存的编辑内容/), '刷新后的草稿恢复');
const restoredTitle = await page.getByLabel('卡片名称').inputValue();
const restoredStep = await page.getByLabel('这一步做什么').first().inputValue();
const restoredSecondStep = await page.getByLabel('这一步做什么').nth(1).inputValue();
if (restoredTitle !== '去银行取号') errors.push(`刷新后标题未恢复：${restoredTitle}`);
if (restoredStep !== '在取号机取号') errors.push(`刷新后步骤未恢复：${restoredStep}`);
if (restoredSecondStep !== '把号码单交给窗口') {
  errors.push(`刷新后第二步未恢复：${restoredSecondStep}`);
}
notes.push('刷新编辑页后可恢复未保存的标题和步骤');

await page.getByLabel(/添加照片/).first().setInputFiles('public/icons/icon-192.png');
await expectVisible(page.getByAltText('第 1 步照片提示'), '编辑器照片预览');
notes.push('步骤照片压缩后显示在编辑器和实时预览中');

await page.getByRole('button', { name: '预览长辈端' }).click();
const previewDialog = page.getByRole('dialog');
await expectVisible(previewDialog.getByRole('heading', { name: '长辈端预览' }), '预览弹层');
await expectVisible(previewDialog.getByText('去银行取号'), '预览中的卡片名');
await expectVisible(previewDialog.getByText('在取号机取号'), '预览中的步骤');
await expectVisible(previewDialog.getByAltText('照片提示'), '预览中的照片提示');
await previewDialog.getByRole('button', { name: '查看下一步' }).click();
await expectVisible(previewDialog.getByText('把号码单交给窗口'), '预览切换到第 2 步');
await expectVisible(previewDialog.getByText('还没填写具体提示'), '预览提示未填写具体提示');
if ((await previewDialog.getByAltText('照片提示').count()) !== 0) {
  errors.push('第 2 步没有照片，预览却仍显示照片');
}
await previewDialog.getByRole('button', { name: '查看上一步' }).click();
await expectVisible(previewDialog.getByText('在取号机取号'), '预览切回第 1 步');
await shot('m14b-live-preview');
await previewDialog.getByRole('button', { name: '继续编辑' }).click();

await page.getByRole('button', { name: '保存卡片' }).click();
await expectVisible(page.getByRole('heading', { name: '行动卡', exact: true }), '保存后列表');
await expectVisible(page.getByRole('heading', { name: '去银行取号' }), '新卡片');
await expectVisible(page.getByText('未开始', { exact: true }), '未开始状态');
await page.reload({ waitUntil: 'networkidle' });
await expectVisible(page.getByRole('heading', { name: '去银行取号' }), '刷新后新卡片');
await shot('m15-new-saved');

await page.getByRole('button', { name: '进入长辈模式' }).first().click();
await expectVisible(page.getByRole('heading', { name: '去银行取号' }), '带照片卡片开场');
await page.getByRole('button', { name: /我准备好了/ }).click();
await expectVisible(page.getByAltText('第 1 步照片提示'), '长辈步骤照片');
await shot('m14c-step-photo');
await page.getByRole('button', { name: '放大照片提示' }).click();
const photoDialog = page.getByRole('dialog');
await expectVisible(photoDialog.getByRole('heading', { name: '照片提示' }), '照片放大弹层');
await shot('m14d-photo-zoom');
await photoDialog.getByRole('button', { name: '看清楚了' }).click();
await page.getByRole('button', { name: /卡住了？需要帮助/ }).click();
const helpPhotoDialog = page.getByRole('dialog');
await expectVisible(helpPhotoDialog.getByAltText('照片提示'), '求助弹层照片提示');
await helpPhotoDialog.getByRole('button', { name: '关闭' }).click();
await page.goto(`${BASE}/#/cards`, { waitUntil: 'networkidle' });
notes.push('长辈步骤页显示照片提示，可放大查看，求助弹层也显示照片');

await page.getByRole('button', { name: '分享行动卡' }).first().click();
await expectVisible(page.getByText('链接中包含的完整内容'), '新卡片分享预览');
await expectVisible(page.getByText('去银行取号'), '新卡片分享标题');
await page.getByLabel(/没有真实姓名/).check();
await page.getByLabel(/没有病情/).check();
const newShareUrl = await page.getByLabel('行动卡链接').inputValue();
if (!newShareUrl.includes('#/import?d=1.')) {
  errors.push(`新卡片分享链接格式不正确：${newShareUrl.slice(0, 80)}`);
}
if (newShareUrl.length > 6000) errors.push('新卡片分享链接超过安全长度');
const newLinkPreview = await page.getByLabel('链接中包含的完整内容').textContent();
if (newLinkPreview?.includes('data:image')) errors.push('分享链接包含照片数据');
notes.push('分享链接不包含任何照片数据');
await page.getByRole('button', { name: '关闭' }).click();

const newReceiverContext = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'zh-CN',
});
const newReceiverPage = await newReceiverContext.newPage();
newReceiverPage.on('pageerror', (error) =>
  errors.push(`新卡接收端 pageerror: ${error.message}`),
);
newReceiverPage.on('console', (message) => {
  if (message.type() === 'error') errors.push(`新卡接收端 console: ${message.text()}`);
});

await newReceiverPage.goto(newShareUrl, { waitUntil: 'networkidle' });
await expectVisible(
  newReceiverPage.getByRole('heading', { name: '去银行取号' }),
  '新卡片导入预览',
);
await expectVisible(newReceiverPage.getByText('共 2 步'), '新卡片导入步数');
await newReceiverPage.getByRole('button', { name: /收下，开始/ }).click();
await expectVisible(
  newReceiverPage.getByRole('button', { name: /我准备好了/ }),
  '新卡片接收端开场',
);
await newReceiverPage.getByRole('button', { name: /我准备好了/ }).click();
await expectVisible(
  newReceiverPage.getByRole('button', { name: /做完了，下一步/ }),
  '新卡片接收端第 1 步',
);
if ((await newReceiverPage.getByAltText('第 1 步照片提示').count()) !== 0) {
  errors.push('导入后的卡片不应携带照片');
}
await newReceiverPage.getByRole('button', { name: /做完了，下一步/ }).click();
await expectVisible(newReceiverPage.getByText('第 2 步，共 2 步'), '新卡片接收端第 2 步');
await newReceiverPage.reload({ waitUntil: 'networkidle' });
await expectVisible(
  newReceiverPage.getByText('第 2 步，共 2 步'),
  '新卡片接收端刷新后进度',
);
await newReceiverPage.goBack();
await expectVisible(newReceiverPage.getByText('第 1 步，共 2 步'), '浏览器后退到第 1 步');
await newReceiverPage.screenshot({ path: `${OUT}/m16-new-card-import.png` });
notes.push('新建卡片可直接分享并在独立接收端导入，两步进度在接收端独立保存，浏览器后退可回到上一步');
await newReceiverContext.close();

const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zcwl-e2e-'));
const persistentOptions = {
  executablePath: CHROME,
  headless: true,
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'zh-CN',
};
let persistentContext = await chromium.launchPersistentContext(profileDir, persistentOptions);
let persistentPage = persistentContext.pages()[0] ?? (await persistentContext.newPage());
persistentPage.on('pageerror', (error) =>
  errors.push(`重开浏览器端 pageerror: ${error.message}`),
);
persistentPage.on('console', (message) => {
  if (message.type() === 'error') errors.push(`重开浏览器端 console: ${message.text()}`);
});

await persistentPage.goto(newShareUrl, { waitUntil: 'networkidle' });
await persistentPage.getByRole('button', { name: /收下，开始/ }).click();
await persistentPage.getByRole('button', { name: /我准备好了/ }).click();
await persistentPage.getByRole('button', { name: /做完了，下一步/ }).click();
await expectVisible(persistentPage.getByText('第 2 步，共 2 步'), '持久化接收端第 2 步');
await persistentContext.close();

persistentContext = await chromium.launchPersistentContext(profileDir, persistentOptions);
persistentPage = persistentContext.pages()[0] ?? (await persistentContext.newPage());
persistentPage.on('pageerror', (error) =>
  errors.push(`重开浏览器端 pageerror: ${error.message}`),
);
persistentPage.on('console', (message) => {
  if (message.type() === 'error') errors.push(`重开浏览器端 console: ${message.text()}`);
});

await persistentPage.goto(`${BASE}/#/elder`, { waitUntil: 'networkidle' });
await expectVisible(persistentPage.getByText(/上次停在第 2 步/), '关闭浏览器后的进度提示');
await persistentPage.getByRole('button', { name: /去银行取号/ }).first().click();
await expectVisible(
  persistentPage.getByRole('button', { name: /继续做第 2 步/ }),
  '关闭浏览器后的续做按钮',
);
await persistentPage.getByRole('button', { name: /继续做第 2 步/ }).click();
await expectVisible(persistentPage.getByText('第 2 步，共 2 步'), '重开后恢复到第 2 步');
await persistentPage.screenshot({ path: `${OUT}/m17-browser-restart.png` });
notes.push('关闭整个浏览器并用同一浏览器配置重开，本地进度可恢复到第 2 步');
await persistentContext.close();
fs.rmSync(profileDir, { recursive: true, force: true });

await page.setViewportSize({ width: 1280, height: 900 });
await page.goto(`${BASE}/#/cards/new`, { waitUntil: 'networkidle' });
await page.getByLabel('卡片名称').fill('实时预览测试卡');
await page.getByLabel('这一步做什么').fill('先看指示牌');
await page.getByLabel('具体提示').fill('把号码单拿在手上，听不清就请对方再说一遍。');
await page.getByLabel(/添加照片/).first().setInputFiles('public/icons/icon-192.png');
await expectVisible(page.getByAltText('第 1 步照片提示'), '桌面编辑器照片预览');
await page.getByRole('button', { name: '再添加一步' }).click();
await page.getByLabel('这一步做什么').nth(1).fill('把号码单交给窗口');
await page.getByLabel('具体提示').nth(1).fill('窗口在左手边第二个，排队时看屏幕叫号。');
await expectVisible(page.getByRole('heading', { name: '长辈端实时预览' }), '桌面实时预览');
const livePreview = page.getByRole('region', { name: '长辈端预览' });
await expectVisible(livePreview.getByText('实时预览测试卡'), '桌面预览实时更新');
await expectVisible(livePreview.getByText('把号码单拿在手上'), '桌面预览显示具体提示');
await expectVisible(livePreview.getByAltText('照片提示'), '桌面预览显示照片');
await livePreview.getByRole('button', { name: '查看下一步' }).click();
if ((await livePreview.getByAltText('照片提示').count()) !== 0) {
  errors.push('桌面预览切到无照片步骤后仍显示照片');
}
await expectVisible(livePreview.getByText('第 2 步，共 2 步'), '桌面预览步骤计数');
await expectVisible(livePreview.getByText('把号码单交给窗口'), '桌面预览切换到第 2 步');
await expectVisible(livePreview.getByText('窗口在左手边第二个'), '桌面预览第 2 步具体提示');
await livePreview.getByRole('button', { name: '查看上一步' }).click();
await expectVisible(livePreview.getByText('先看指示牌'), '桌面预览切回第 1 步');
notes.push('实时预览可左右切换步骤并显示具体提示');
await checkLayout('桌面编辑预览');
await shot('d01-live-preview');

await browser.close();

console.log('--- 布局与关键指标 ---');
for (const note of notes) console.log(`· ${note}`);

if (errors.length > 0) {
  console.error(`\n发现 ${errors.length} 个问题：`);
  for (const error of errors) console.error(`✗ ${error}`);
  process.exit(1);
}

console.log('\n✓ 移动端全流程通过，无控制台错误，无横向滚动。');