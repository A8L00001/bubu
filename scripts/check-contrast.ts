import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

export type RGB = [number, number, number];
export type Tokens = Record<string, RGB>;

const CSS_PATH = new URL('../src/index.css', import.meta.url);

function parseBlock(css: string, selector: string): Tokens {
  const match = css.match(new RegExp(selector.replace('.', '\\.') + '\\s*\\{([^}]*)\\}'));
  if (!match) throw new Error(`找不到 ${selector} 令牌块`);
  const tokens: Tokens = {};
  for (const [, name, value] of match[1].matchAll(/--([\w-]+):\s*([\d\s]+);/g)) {
    const parts = value.trim().split(/\s+/).map(Number);
    if (parts.length === 3) tokens[name] = parts as RGB;
  }
  return tokens;
}

export function readTokens(): { base: Tokens; elder: Tokens } {
  const css = fs.readFileSync(CSS_PATH, 'utf8');
  return { base: parseBlock(css, ':root'), elder: parseBlock(css, '.elder-theme') };
}

export function hex([r, g, b]: RGB): string {
  return '#' + [r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase();
}

export function mix(fg: RGB, alpha: number, bg: RGB): RGB {
  return fg.map((c, i) => Math.round(alpha * c + (1 - alpha) * bg[i])) as RGB;
}

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function luminance([r, g, b]: RGB): number {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(fg: RGB, bg: RGB): number {
  const a = luminance(fg);
  const b = luminance(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

type Category = 'text' | 'large' | 'border' | 'elder';
const MINIMUM: Record<Category, number> = { text: 4.5, large: 3, border: 3, elder: 7 };

interface Pair {
  name: string;
  category: Category;
  fg: RGB;
  bg: RGB;
}

export function buildPairs(): Pair[] {
  const { base: t, elder: e } = readTokens();
  const elder = { ...t, ...e };
  const pairs: Pair[] = [];
  const add = (name: string, category: Category, fg: RGB, bg: RGB) =>
    pairs.push({ name, category, fg, bg });

  const bodyInks: Array<[string, RGB]> = [
    ['ink', t.ink],
    ['muted', t.muted],
    ['amber', t.amber],
    ['green', t.green],
    ['rose', t.rose],
  ];
  const bodyBgs: Array<[string, RGB]> = [
    ['paper', t.paper],
    ['surface', t.surface],
    ['note', t.note],
    ['green-soft', t['green-soft']],
    ['amber-soft', t['amber-soft']],
    ['rose-soft', t['rose-soft']],
    ['peach', t.peach],
  ];
  for (const [inkName, ink] of bodyInks) {
    for (const [bgName, bg] of bodyBgs) {
      if (inkName === 'amber' && !['paper', 'surface', 'amber-soft'].includes(bgName)) continue;
      if (inkName === 'green' && !['paper', 'surface', 'green-soft', 'green-tint'].includes(bgName)) continue;
      if (inkName === 'rose' && !['paper', 'surface', 'rose-soft'].includes(bgName)) continue;
      add(`${inkName} / ${bgName}`, 'text', ink, bg);
    }
  }
  add('amber / amber-hover', 'text', t.amber, t['amber-hover']);

  add('white / green', 'text', t.surface, t.green);
  add('white / green-deep', 'text', t.surface, t['green-deep']);
  add('on-green / green', 'text', t['on-green'], t.green);
  add('on-green / green-deep', 'text', t['on-green'], t['green-deep']);
  add('amber / amber-soft（帮助按钮）', 'text', t.amber, t['amber-soft']);

  add('green / paper（大标题）', 'large', t.green, t.paper);
  add('green / surface（大标题）', 'large', t.green, t.surface);
  add('ink / paper（大标题）', 'large', t.ink, t.paper);

  add('control-border / paper', 'border', t['control-border'], t.paper);
  add('control-border / surface', 'border', t['control-border'], t.surface);

  const elderBgs: Array<[string, RGB]> = [
    ['paper', elder.paper],
    ['surface', elder.surface],
    ['note', elder.note],
    ['green-soft', elder['green-soft']],
    ['amber-soft', elder['amber-soft']],
    ['peach/40 over surface', mix(elder.peach, 0.4, elder.surface)],
  ];
  for (const [bgName, bg] of elderBgs) {
    add(`elder ink / ${bgName}`, 'elder', elder.ink, bg);
    add(`elder muted / ${bgName}`, 'elder', elder.muted, bg);
  }
  return pairs;
}

export function runContrastCheck(): { failures: string[]; lines: string[] } {
  const failures: string[] = [];
  const lines: string[] = [];
  for (const pair of buildPairs()) {
    const ratio = contrastRatio(pair.fg, pair.bg);
    const min = MINIMUM[pair.category];
    const ok = ratio >= min;
    lines.push(
      `${ok ? 'PASS' : 'FAIL'}  ${pair.category.padEnd(6)} ${ratio.toFixed(2)}:1 (≥${min}:1)  ${pair.name}  ${hex(pair.fg)} on ${hex(pair.bg)}`,
    );
    if (!ok) failures.push(`${pair.name}: ${ratio.toFixed(2)}:1 < ${min}:1`);
  }
  return { failures, lines };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const { failures, lines } = runContrastCheck();
  console.log('--- WCAG 对比度（令牌源：src/index.css） ---');
  for (const line of lines) console.log(line);
  if (failures.length > 0) {
    console.error(`\n发现 ${failures.length} 个不达标组合：`);
    for (const failure of failures) console.error('✗ ' + failure);
    process.exit(1);
  }
  console.log('\n✓ 对比度检查通过');
}