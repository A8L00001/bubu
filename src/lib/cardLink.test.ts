import { describe, expect, it } from 'vitest';
import { createDemoCard } from '../data/demo';
import {
  buildPortableCard,
  createCardLink,
  decodeCardLink,
  MAX_IMPORT_DATA_LENGTH,
  serializePortableCard,
} from './cardLink';
import { scanSensitiveText } from './sensitive';
import type { ActionCard } from '../types';

function payloadFrom(url: string): string {
  return url.split('?d=')[1] ?? '';
}

describe('portable card links', () => {
  it('keeps only portable fields and excludes private details', () => {
    const card: ActionCard = {
      ...createDemoCard(),
      title: '去社区医院复查',
      purpose: '按预约时间完成复查。',
      destination: '幸福路 88 号第三诊室',
      dateText: '周四下午 3 点',
      contact: { name: '秘密联系人', relation: '女儿', phone: '13912345678' },
      lastRun: { stepIndex: 2, updatedAt: Date.now(), difficultStepIndexes: [1] },
      steps: [
        {
          id: 's1',
          title: '到窗口报到',
          hint: '把就诊卡交给窗口。',
          detailHint: '如果听不清，请对方再说一遍。',
        },
      ],
    };

    const { snapshot, sensitiveHits } = buildPortableCard(card);
    const text = serializePortableCard(snapshot);

    expect(sensitiveHits).toEqual([]);
    expect(Object.keys(snapshot).sort()).toEqual(
      ['closing', 'prepItems', 'purpose', 'steps', 'title'].sort(),
    );
    expect(text).toContain('标题：去社区医院复查');
    expect(text).not.toContain(card.destination);
    expect(text).not.toContain(card.dateText);
    expect(text).not.toContain(card.contact.name);
    expect(text).not.toContain(card.contact.phone);
    expect(text).not.toContain('困难');
  });

  it('round-trips a versioned link through strict decoding', () => {
    const card = createDemoCard();
    const { snapshot } = buildPortableCard(card);
    const created = createCardLink(snapshot, 'https://example.com/app/?from=home#/cards');

    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.url.startsWith('https://example.com/app/?from=home#/import?d=1.')).toBe(true);

    const decoded = decodeCardLink(payloadFrom(created.url));
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.snapshot).toEqual(snapshot);
  });

  it('detects common sensitive formats without claiming completeness', () => {
    const hits = scanSensitiveText([
      '电话 13912345678',
      '座机 010-12345678',
      '证件 110101199001011234',
      '邮箱 name@example.com',
    ]);

    expect(hits).toEqual(
      expect.arrayContaining([
        { kind: 'phone', count: 1 },
        { kind: 'landline', count: 1 },
        { kind: 'id', count: 1 },
        { kind: 'email', count: 1 },
      ]),
    );
  });

  it('rejects missing, malformed, incompatible, tampered and oversized data', () => {
    expect(decodeCardLink(undefined)).toMatchObject({ ok: false, reason: 'missing' });
    expect(decodeCardLink('not-a-link')).toMatchObject({ ok: false, reason: 'format' });
    expect(decodeCardLink('2.abcdefg.abc')).toMatchObject({ ok: false, reason: 'version' });
    expect(decodeCardLink('a'.repeat(MAX_IMPORT_DATA_LENGTH + 1))).toMatchObject({
      ok: false,
      reason: 'too-long',
    });

    const { snapshot } = buildPortableCard(createDemoCard());
    const created = createCardLink(snapshot, 'https://example.com/');
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const [version, checksum, body] = payloadFrom(created.url).split('.');
    const tamperedBody = (body[0] === 'A' ? 'B' : 'A') + body.slice(1);
    const tampered = decodeCardLink(`${version}.${checksum}.${tamperedBody}`);
    expect(tampered).toMatchObject({ ok: false, reason: 'checksum' });
  });

  it('rejects incomplete content and links that are too long', () => {
    const { snapshot } = buildPortableCard(createDemoCard());
    const invalid = createCardLink({ ...snapshot, title: '' }, 'https://example.com/');
    expect(invalid).toMatchObject({ ok: false, reason: 'content' });

    const hugeSteps = Array.from({ length: 10 }, () => ({
      title: '步'.repeat(30),
      hint: '示'.repeat(140),
      detailHint: '详'.repeat(240),
    }));
    const huge = createCardLink(
      {
        title: '很长的行动卡',
        purpose: '目'.repeat(120),
        prepItems: Array.from({ length: 8 }, () => '备'.repeat(12)),
        steps: hugeSteps,
        closing: '完'.repeat(120),
      },
      'https://example.com/',
    );
    expect(huge).toMatchObject({ ok: false, reason: 'too-long' });
  });
});