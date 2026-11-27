import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { hex, readTokens } from '../../scripts/check-contrast.ts';

function publicFile(relative: string): Buffer {
  return fs.readFileSync(new URL(`../../public/${relative}`, import.meta.url));
}

function rootFile(relative: string): string {
  return fs.readFileSync(new URL(`../../${relative}`, import.meta.url), 'utf8');
}

function pngSize(buffer: Buffer): { width: number; height: number } {
  expect(buffer.subarray(0, 8)).toEqual(
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  );
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

type ManifestIcon = { src: string; sizes: string; type: string; purpose?: string };

describe('PWA 配置', () => {
  const manifest = JSON.parse(publicFile('manifest.webmanifest').toString('utf8')) as {
    name: string;
    short_name: string;
    start_url: string;
    scope: string;
    display: string;
    theme_color: string;
    background_color: string;
    lang: string;
    icons: ManifestIcon[];
  };

  it('manifest 满足安装所需字段', () => {
    expect(manifest.name).toBe('步步卡 · 这次我自己来');
    expect(manifest.short_name).toBeTruthy();
    expect(manifest.start_url).toBe('./#/');
    expect(manifest.scope).toBe('./');
    expect(manifest.display).toBe('standalone');
    expect(manifest.lang).toBe('zh-CN');
    expect(manifest.theme_color).toBe(hex(readTokens().base.green));
    expect(manifest.background_color).toBe(hex(readTokens().base.paper));
  });

  it('manifest 提供 192 / 512 / maskable 图标', () => {
    expect(
      manifest.icons.some((icon) => icon.sizes === '192x192' && icon.purpose === 'any'),
    ).toBe(true);
    expect(
      manifest.icons.some((icon) => icon.sizes === '512x512' && icon.purpose === 'any'),
    ).toBe(true);
    expect(
      manifest.icons.some((icon) => icon.sizes === '512x512' && icon.purpose === 'maskable'),
    ).toBe(true);
  });

  it('图标文件存在且尺寸正确', () => {
    const cases = [
      ['icons/icon-192.png', 192],
      ['icons/icon-512.png', 512],
      ['icons/maskable-512.png', 512],
      ['icons/apple-touch-icon.png', 180],
    ] as const;

    for (const [file, size] of cases) {
      expect({ file, ...pngSize(publicFile(file)) }).toEqual({
        file,
        width: size,
        height: size,
      });
    }
  });

  it('页面接入 manifest 与 iOS 添加到主屏幕配置', () => {
    const html = rootFile('index.html');
    expect(html).toContain('rel="manifest"');
    expect(html).toContain('./manifest.webmanifest');
    expect(html).toContain('rel="apple-touch-icon"');
    expect(html).toContain('./icons/apple-touch-icon.png');
    expect(html).toContain('name="mobile-web-app-capable"');
    expect(html).toContain('name="apple-mobile-web-app-capable"');
  });

  it('Service Worker 缓存应用外壳并注册', () => {
    const sw = publicFile('sw.js').toString('utf8');
    for (const eventName of ['install', 'activate', 'fetch']) {
      expect(sw).toContain(`addEventListener('${eventName}'`);
    }
    expect(sw).toContain("new URL('./index.html', self.location.href)");
    expect(sw).toContain('cache.match(INDEX_URL, { ignoreVary: true })');
    expect(sw).toContain('const PRECACHE_ASSETS = [];');
    expect(rootFile('src/main.tsx')).toContain("new URL('sw.js', document.baseURI)");
  });

  it('构建时会注入带哈希的资源预缓存清单', () => {
    const pkg = JSON.parse(rootFile('package.json')) as { scripts: Record<string, string> };
    expect(pkg.scripts.build).toContain('inject-precache.mjs');
    expect(fs.existsSync(new URL('../../scripts/inject-precache.mjs', import.meta.url))).toBe(true);
  });
});