import type { ActionCard, PortableCardSnapshot } from '../types';
import { scanSensitiveText, type SensitiveHit } from './sensitive';

export const SHARE_LINK_VERSION = 1;
export const MAX_SHARE_URL_LENGTH = 6000;
export const MAX_IMPORT_DATA_LENGTH = 20_000;
const MAX_RAW_BYTES = 12_000;
const MAX_STEPS = 10;
const MAX_PREP_ITEMS = 8;

function clean(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

function charLength(value: string): number {
  return Array.from(value).length;
}

export function buildPortableCard(card: ActionCard): {
  snapshot: PortableCardSnapshot;
  sensitiveHits: SensitiveHit[];
} {
  const snapshot: PortableCardSnapshot = {
    title: clean(card.title),
    purpose: clean(card.purpose),
    prepItems: card.prepItems.map(clean).filter(Boolean),
    steps: card.steps.map((step) => ({
      title: clean(step.title),
      hint: clean(step.hint),
      detailHint: clean(step.detailHint),
    })),
    closing: clean(card.closing),
  };

  const sensitiveHits = scanSensitiveText([
    snapshot.title,
    snapshot.purpose,
    ...snapshot.prepItems,
    ...snapshot.steps.flatMap((step) => [step.title, step.hint, step.detailHint]),
    snapshot.closing,
  ]);

  return { snapshot, sensitiveHits };
}

export function serializePortableCard(snapshot: PortableCardSnapshot): string {
  const lines: string[] = [`标题：${snapshot.title}`];
  if (snapshot.purpose) lines.push(`用途：${snapshot.purpose}`);
  if (snapshot.prepItems.length > 0) {
    lines.push('准备：');
    for (const item of snapshot.prepItems) lines.push(`- ${item}`);
  }
  lines.push('步骤：');
  snapshot.steps.forEach((step, index) => {
    lines.push(`${index + 1}. ${step.title}`);
    if (step.hint) lines.push(`   提示：${step.hint}`);
    if (step.detailHint) lines.push(`   详细：${step.detailHint}`);
  });
  if (snapshot.closing) {
    lines.push('完成：');
    lines.push(snapshot.closing);
  }
  return lines.join('\n');
}

type SnapshotResult =
  | { ok: true; snapshot: PortableCardSnapshot }
  | { ok: false; message: string };

function normalizeSnapshot(input: unknown): SnapshotResult {
  if (!input || typeof input !== 'object') {
    return { ok: false, message: '行动卡内容格式不正确。' };
  }

  const data = input as Partial<PortableCardSnapshot>;
  if (typeof data.title !== 'string' || typeof data.purpose !== 'string') {
    return { ok: false, message: '行动卡标题或用途缺失。' };
  }
  if (!Array.isArray(data.prepItems) || !Array.isArray(data.steps)) {
    return { ok: false, message: '行动卡准备清单或步骤缺失。' };
  }
  if (typeof data.closing !== 'string') {
    return { ok: false, message: '行动卡结束语格式不正确。' };
  }

  const title = clean(data.title);
  const purpose = clean(data.purpose);
  const closing = clean(data.closing);

  if (!title || charLength(title) > 20) {
    return { ok: false, message: '行动卡标题为空或过长。' };
  }
  if (charLength(purpose) > 120 || charLength(closing) > 120) {
    return { ok: false, message: '行动卡文字超过可分享长度。' };
  }

  if (
    data.prepItems.length > MAX_PREP_ITEMS ||
    data.prepItems.some((item) => typeof item !== 'string')
  ) {
    return { ok: false, message: '准备清单数量或格式不正确。' };
  }
  const prepItems = data.prepItems.map((item) => clean(item as string)).filter(Boolean);
  if (prepItems.length > MAX_PREP_ITEMS || prepItems.some((item) => charLength(item) > 12)) {
    return { ok: false, message: '准备清单单项过长。' };
  }

  if (data.steps.length < 1 || data.steps.length > MAX_STEPS) {
    return { ok: false, message: '行动卡步骤数量不正确。' };
  }

  const steps: PortableCardSnapshot['steps'] = [];
  for (const rawStep of data.steps) {
    let values: unknown[];
    if (Array.isArray(rawStep)) {
      if (rawStep.length !== 3) {
        return { ok: false, message: '行动卡步骤格式不正确。' };
      }
      values = rawStep;
    } else if (rawStep && typeof rawStep === 'object') {
      const step = rawStep as Partial<PortableCardSnapshot['steps'][number]>;
      values = [step.title, step.hint, step.detailHint];
    } else {
      return { ok: false, message: '行动卡步骤格式不正确。' };
    }
    const [rawTitle, rawHint, rawDetail] = values;
    if (
      typeof rawTitle !== 'string' ||
      typeof rawHint !== 'string' ||
      typeof rawDetail !== 'string'
    ) {
      return { ok: false, message: '行动卡步骤内容格式不正确。' };
    }
    const stepTitle = clean(rawTitle);
    const hint = clean(rawHint);
    const detailHint = clean(rawDetail);
    if (!stepTitle || charLength(stepTitle) > 30) {
      return { ok: false, message: '行动卡步骤标题为空或过长。' };
    }
    if (charLength(hint) > 140 || charLength(detailHint) > 240) {
      return { ok: false, message: '行动卡提示超过可分享长度。' };
    }
    steps.push({ title: stepTitle, hint, detailHint });
  }

  return {
    ok: true,
    snapshot: { title, purpose, prepItems, steps, closing },
  };
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(value: string): Uint8Array {
  if (!value || !/^[A-Za-z0-9_-]+$/.test(value)) throw new Error('invalid base64url');
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function checksum(bytes: Uint8Array): string {
  let hash = 0x811c9dc5;
  for (const byte of bytes) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36).padStart(7, '0');
}

function toWire(snapshot: PortableCardSnapshot): unknown[] {
  return [
    snapshot.title,
    snapshot.purpose,
    snapshot.prepItems,
    snapshot.steps.map((step) => [step.title, step.hint, step.detailHint]),
    snapshot.closing,
  ];
}

function fromWire(value: unknown): unknown {
  if (!Array.isArray(value) || value.length !== 5) return null;
  const [title, purpose, prepItems, steps, closing] = value;
  if (!Array.isArray(steps)) return null;
  return {
    title,
    purpose,
    prepItems,
    steps,
    closing,
  };
}

export type CreateCardLinkResult =
  | { ok: true; url: string; payloadLength: number }
  | { ok: false; reason: 'content' | 'too-long'; message: string };

export function createCardLink(
  snapshot: PortableCardSnapshot,
  baseUrl: string,
): CreateCardLinkResult {
  const normalized = normalizeSnapshot(snapshot);
  if (!normalized.ok) {
    return {
      ok: false,
      reason: 'content',
      message: '最近修改里还有未填完整的内容，暂时不能生成链接。请先补全后再试。',
    };
  }

  const bytes = new TextEncoder().encode(JSON.stringify(toWire(normalized.snapshot)));
  if (bytes.length > MAX_RAW_BYTES) {
    return {
      ok: false,
      reason: 'too-long',
      message: '这张行动卡内容较多，无法生成可靠的手机链接。请改用文字模板。',
    };
  }

  const payload = `${SHARE_LINK_VERSION}.${checksum(bytes)}.${bytesToBase64Url(bytes)}`;
  const base = baseUrl.split('#')[0];
  const url = `${base}#/import?d=${payload}`;

  if (url.length > MAX_SHARE_URL_LENGTH) {
    return {
      ok: false,
      reason: 'too-long',
      message: `链接约 ${url.length} 个字符，超过建议的 ${MAX_SHARE_URL_LENGTH} 字符，部分手机会截断。请改用文字模板，或精简步骤后再试。`,
    };
  }

  return { ok: true, url, payloadLength: payload.length };
}

export type CardLinkErrorReason =
  | 'missing'
  | 'too-long'
  | 'format'
  | 'version'
  | 'checksum'
  | 'content';

export type DecodeCardLinkResult =
  | { ok: true; snapshot: PortableCardSnapshot }
  | { ok: false; reason: CardLinkErrorReason; message: string };

export function decodeCardLink(data: string | null | undefined): DecodeCardLinkResult {
  if (!data || !data.trim()) {
    return {
      ok: false,
      reason: 'missing',
      message: '链接里没有行动卡内容。请让家人重新分享一次。',
    };
  }

  const raw = data.trim();
  if (raw.length > MAX_IMPORT_DATA_LENGTH) {
    return {
      ok: false,
      reason: 'too-long',
      message: '这个链接太长，可能没有完整传过来。请让家人改用文字模板后再试。',
    };
  }

  const parts = raw.split('.');
  if (parts.length !== 3) {
    return {
      ok: false,
      reason: 'format',
      message: '链接内容不完整或格式不正确。请确认整条链接都复制过来了。',
    };
  }

  const [versionText, expectedChecksum, payload] = parts;
  if (!/^\d+$/.test(versionText)) {
    return {
      ok: false,
      reason: 'format',
      message: '链接内容不完整或格式不正确。请确认整条链接都复制过来了。',
    };
  }
  if (Number(versionText) !== SHARE_LINK_VERSION) {
    return {
      ok: false,
      reason: 'version',
      message: `这个链接来自其他版本（v${versionText}），当前页面暂时无法导入。请让家人重新分享。`,
    };
  }

  let bytes: Uint8Array;
  try {
    bytes = base64UrlToBytes(payload);
  } catch {
    return {
      ok: false,
      reason: 'format',
      message: '链接内容不完整或格式不正确。请确认整条链接都复制过来了。',
    };
  }

  if (bytes.length > MAX_RAW_BYTES) {
    return {
      ok: false,
      reason: 'too-long',
      message: '链接里的行动卡内容过长，请让家人精简步骤后再分享。',
    };
  }

  if (checksum(bytes) !== expectedChecksum) {
    return {
      ok: false,
      reason: 'checksum',
      message: '链接内容在传递中可能被截断或改动。请让家人重新分享一次。',
    };
  }

  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return {
      ok: false,
      reason: 'format',
      message: '链接内容无法读取，请让家人重新分享一次。',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return {
      ok: false,
      reason: 'format',
      message: '链接内容无法读取，请让家人重新分享一次。',
    };
  }

  const normalized = normalizeSnapshot(fromWire(parsed));
  if (!normalized.ok) {
    return {
      ok: false,
      reason: 'content',
      message: `链接里的行动卡内容不完整：${normalized.message}`,
    };
  }

  return { ok: true, snapshot: normalized.snapshot };
}