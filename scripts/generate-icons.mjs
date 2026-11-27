import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const CHROME =
  process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT_DIR = path.resolve('public/icons');
fs.mkdirSync(OUT_DIR, { recursive: true });

const BRAND = '#3F6B50';
const PAPER = '#FBF8F3';

// Lucide HandHeart (24x24), scaled and centered in the 64 viewBox.
const GLYPH = `
  <g transform="translate(32 32) scale(2.3) translate(-11.5 -12.5)" fill="none" stroke="${PAPER}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M11 14h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 16"/>
    <path d="m7 20 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9"/>
    <path d="m2 15 6 6"/>
    <path d="M19.5 8.5c.7-.7 1.5-1.6 1.5-2.7A2.73 2.73 0 0 0 16 4a2.78 2.78 0 0 0-5 1.8c0 1.2.8 2 1.5 2.8L16 12Z"/>
  </g>
`;

function iconSvg({ radius, scale }) {
  const glyph =
    scale === 1
      ? GLYPH
      : `<g transform="translate(32 32) scale(${scale}) translate(-32 -32)">${GLYPH}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${radius}" fill="${BRAND}"/>${glyph}</svg>`;
}

const targets = [
  { file: 'icon-192.png', size: 192, svg: iconSvg({ radius: 18, scale: 1 }) },
  { file: 'icon-512.png', size: 512, svg: iconSvg({ radius: 18, scale: 1 }) },
  { file: 'maskable-512.png', size: 512, svg: iconSvg({ radius: 0, scale: 0.68 }) },
  { file: 'apple-touch-icon.png', size: 180, svg: iconSvg({ radius: 0, scale: 0.8 }) },
];

const browser = await chromium.launch({ executablePath: CHROME, headless: true });

for (const { file, size, svg } of targets) {
  const context = await browser.newContext({
    viewport: { width: size, height: size },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  await page.setContent(
    `<!doctype html><html><head><style>html,body{margin:0;padding:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style></head><body>${svg}</body></html>`,
  );
  await page.screenshot({ path: path.join(OUT_DIR, file), omitBackground: true });
  await context.close();
  console.log(`generated icons/${file} (${size}x${size})`);
}

await browser.close();