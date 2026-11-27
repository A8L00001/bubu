import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:4173';
const CHROME =
  process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = '.artifacts';

fs.mkdirSync(OUT, { recursive: true });

const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zcwl-pwa-'));
const context = await chromium.launchPersistentContext(profileDir, {
  executablePath: CHROME,
  headless: true,
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'zh-CN',
});
const page = context.pages()[0] ?? (await context.newPage());

const errors = [];
const notes = [];
let offlinePhase = false;

page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
page.on('console', (message) => {
  if (message.type() === 'error' && !offlinePhase) {
    errors.push(`console: ${message.text()}`);
  }
});

try {
  await page.goto(BASE, { waitUntil: 'networkidle' });

  const manifest = await page.evaluate(async () => {
    const link = document.querySelector('link[rel="manifest"]');
    if (!link) return { error: '缺少 link[rel=manifest]' };
    const response = await fetch(link.href);
    const data = await response.json();
    return {
      href: link.getAttribute('href'),
      status: response.status,
      contentType: response.headers.get('content-type'),
      name: data.name,
      shortName: data.short_name,
      startUrl: data.start_url,
      scope: data.scope,
      display: data.display,
      themeColor: data.theme_color,
      lang: data.lang,
      icons: data.icons.map((icon) => `${icon.sizes}:${icon.purpose ?? 'any'}`),
    };
  });
  notes.push(`manifest: ${JSON.stringify(manifest)}`);
  if (manifest.error) errors.push(`manifest: ${manifest.error}`);
  if (manifest.status !== 200) errors.push(`manifest 状态码异常：${manifest.status}`);
  if (!/manifest\+json/.test(manifest.contentType ?? '')) {
    errors.push(`manifest Content-Type 异常：${manifest.contentType}`);
  }
  if (manifest.display !== 'standalone') errors.push('manifest display 不是 standalone');

  const iconSizes = await page.evaluate(async (paths) => {
    const sizes = {};
    for (const path of paths) {
      sizes[path] = await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve(`${img.naturalWidth}x${img.naturalHeight}`);
        img.onerror = () => resolve('加载失败');
        img.src = path;
      });
    }
    return sizes;
  }, [
    './icons/icon-192.png',
    './icons/icon-512.png',
    './icons/maskable-512.png',
    './icons/apple-touch-icon.png',
  ]);
  notes.push(`icons: ${JSON.stringify(iconSizes)}`);
  const expectedIcons = {
    './icons/icon-192.png': '192x192',
    './icons/icon-512.png': '512x512',
    './icons/maskable-512.png': '512x512',
    './icons/apple-touch-icon.png': '180x180',
  };
  for (const [path, size] of Object.entries(expectedIcons)) {
    if (iconSizes[path] !== size) errors.push(`图标尺寸异常：${path} = ${iconSizes[path]}`);
  }

  const iosMeta = await page.evaluate(() => ({
    touchIcon: document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute('href'),
    webAppCapable:
      document.querySelector('meta[name="apple-mobile-web-app-capable"]')?.getAttribute('content'),
    themeColor: document.querySelector('meta[name="theme-color"]')?.getAttribute('content'),
  }));
  notes.push(`iOS meta: ${JSON.stringify(iosMeta)}`);
  if (!iosMeta.touchIcon) errors.push('缺少 apple-touch-icon');
  if (iosMeta.webAppCapable !== 'yes') errors.push('缺少 apple-mobile-web-app-capable=yes');

  const sw = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return { supported: false };
    const registration = await navigator.serviceWorker.ready;
    return {
      supported: true,
      scope: registration.scope,
      active: registration.active?.state ?? null,
      script: registration.active?.scriptURL ?? null,
      controller: Boolean(navigator.serviceWorker.controller),
    };
  });
  if (sw.supported && sw.controller !== true) {
    await page
      .waitForFunction(() => Boolean(navigator.serviceWorker.controller), undefined, {
        timeout: 5000,
      })
      .catch(() => {});
    sw.controllerAfterClaim = await page.evaluate(() =>
      Boolean(navigator.serviceWorker.controller),
    );
  }
  notes.push(`service worker: ${JSON.stringify(sw)}`);
  if (!sw.supported || sw.active !== 'activated') errors.push('Service Worker 未成功激活');
  if (sw.controller !== true && sw.controllerAfterClaim !== true) {
    errors.push('Service Worker 未接管页面');
  }

  const swSource = await page.evaluate(async () => (await fetch('./sw.js')).text());
  const precacheInjected =
    /const PRECACHE_ASSETS = \[[^\]]*"(?:\.\/|\/)assets\/[^"]+\.js"/.test(swSource);
  notes.push(`sw precache injected: ${precacheInjected}`);
  if (!precacheInjected) errors.push('构建产物 sw.js 未注入预缓存资源');

  let installability;
  try {
    const session = await context.newCDPSession(page);
    const result = await session.send('Page.getInstallabilityErrors');
    installability = result.installabilityErrors;
  } catch (error) {
    installability = `CDP 不可用：${error.message}`;
  }
  notes.push(`installability: ${JSON.stringify(installability)}`);
  const blockingInstallErrors = Array.isArray(installability)
    ? installability.filter((item) => item.errorId !== 'in-incognito')
    : [];
  if (blockingInstallErrors.length > 0) {
    errors.push(`安装性检查未通过：${JSON.stringify(blockingInstallErrors)}`);
  }

  const cachesBefore = await page.evaluate(async () => {
    const names = await caches.keys();
    const counts = {};
    for (const name of names) {
      const cache = await caches.open(name);
      counts[name] = (await cache.keys()).length;
    }
    return counts;
  });
  notes.push(`cache entries: ${JSON.stringify(cachesBefore)}`);

  offlinePhase = true;
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  const offlineHeading = await page
    .getByRole('heading', { name: /这次，我自己来/ })
    .waitFor({ state: 'visible', timeout: 8000 })
    .then(() => true)
    .catch(() => false);
  const offlineCardVisible = await page
    .getByRole('link', { name: /我是子女/ })
    .isVisible()
    .catch(() => false);
  notes.push(`offline reload: heading=${offlineHeading}, childCard=${offlineCardVisible}`);
  if (!offlineHeading || !offlineCardVisible) errors.push('断网刷新后首页未正常渲染');
  await page.screenshot({ path: `${OUT}/p01-pwa-offline.png` });
  await context.setOffline(false);
  offlinePhase = false;

  console.log(notes.map((line) => `- ${line}`).join('\n'));
  if (errors.length) {
    console.error(`\nFAILED (${errors.length}):\n${errors.map((line) => `- ${line}`).join('\n')}`);
    process.exitCode = 1;
  } else {
    console.log('\nPWA checks passed');
  }
} finally {
  await context.close();
  fs.rmSync(profileDir, { recursive: true, force: true });
}