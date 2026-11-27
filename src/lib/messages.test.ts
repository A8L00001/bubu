import { describe, expect, it } from 'vitest';
import { createDemoCard } from '../data/demo';
import {
  buildCompletionMessage,
  buildHelpMessage,
  fallbackDetail,
  fallbackHint,
  FALLBACK_DETAIL,
  FALLBACK_HINT,
} from './messages';

const demo = createDemoCard(1);

describe('progressive help text', () => {
  it('falls back to safe generic hints when the child leaves them empty', () => {
    const step = { id: 's', title: '进医院', hint: '', detailHint: '' };
    expect(fallbackHint(step)).toBe(FALLBACK_HINT);
    expect(fallbackDetail(step)).toBe(FALLBACK_DETAIL);
  });

  it('uses the child-written hints when present', () => {
    const step = demo.steps[0];
    expect(fallbackHint(step)).toBe(step.hint);
    expect(fallbackDetail(step)).toBe(step.detailHint);
  });

  it('builds a help request with only the card title and current step', () => {
    const message = buildHelpMessage(demo, demo.steps[2], 2);
    expect(message).toContain(demo.title);
    expect(message).toContain('第 3 步');
    expect(message).toContain(demo.steps[2].title);
    expect(message).not.toContain('医保卡');
    expect(message).not.toContain('138');
  });
});

describe('completion message', () => {
  it('includes the chosen feeling', () => {
    const message = buildCompletionMessage(demo, 'nervous');
    expect(message).toContain(`我完成了「${demo.title}」`);
    expect(message).toContain('有点紧张，但完成了');
    expect(message).toContain('我自己办好了');
  });

  it('works without a feeling', () => {
    const message = buildCompletionMessage(demo, null);
    expect(message).not.toContain('现在感觉');
    expect(message).toContain('我自己办好了');
  });
});