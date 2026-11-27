import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DIST = path.resolve('dist');
const ASSETS_DIR = path.join(DIST, 'assets');
const SW_PATH = path.join(DIST, 'sw.js');

const assets = fs
  .readdirSync(ASSETS_DIR)
  .filter((file) => /\.(js|css)$/.test(file))
  .sort()
  .map((file) => `./assets/${file}`);

if (assets.length === 0) {
  throw new Error('dist/assets 中没有找到 JS/CSS 资源');
}

const version = crypto.createHash('sha256').update(assets.join('\n')).digest('hex').slice(0, 8);
const source = fs.readFileSync(SW_PATH, 'utf8');

const versionAnchor = "const CACHE_VERSION = 'v1';";
const assetsAnchor = 'const PRECACHE_ASSETS = [];';
if (!source.includes(versionAnchor) || !source.includes(assetsAnchor)) {
  throw new Error('sw.js 缺少预缓存注入锚点，请检查 public/sw.js');
}

const output = source
  .replace(versionAnchor, `const CACHE_VERSION = 'v1-${version}';`)
  .replace(assetsAnchor, `const PRECACHE_ASSETS = ${JSON.stringify(assets)};`);

fs.writeFileSync(SW_PATH, output);
console.log(`precache: ${assets.length} assets, cache version v1-${version}`);