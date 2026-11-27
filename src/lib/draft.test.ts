// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { clearCardDraft, draftKey, loadCardDraft, saveCardDraft } from './draft';

const key = draftKey();
const form = {
  title: '去复诊',
  purpose: '按步骤完成',
  destination: '',
  dateText: '',
  estimatedMinutes: '',
  prepItems: ['医保卡'],
  steps: [{ id: 's1', title: '报到', hint: '', detailHint: '' }],
  contactName: '',
  contactRelation: '',
  contactPhone: '',
  closing: '',
};

afterEach(() => {
  window.sessionStorage.clear();
});

describe('session draft recovery', () => {
  it('saves and restores unsaved edits', () => {
    expect(loadCardDraft(key)).toBeNull();
    saveCardDraft(key, form);
    expect(loadCardDraft(key)).toEqual(form);
    clearCardDraft(key);
    expect(loadCardDraft(key)).toBeNull();
  });

  it('ignores malformed or unrelated drafts', () => {
    window.sessionStorage.setItem(key, '{not json');
    expect(loadCardDraft(key)).toBeNull();

    window.sessionStorage.setItem(
      key,
      JSON.stringify({ savedAt: Date.now(), form: { title: '缺字段' } }),
    );
    expect(loadCardDraft(key)).toBeNull();
  });
});