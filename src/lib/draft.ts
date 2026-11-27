import type { CardFormValues } from '../types';

const DRAFT_PREFIX = 'zcwl.cardDraft.v1.';

interface StoredDraft {
  savedAt: number;
  form: CardFormValues;
}

export function draftKey(cardId?: string): string {
  return `${DRAFT_PREFIX}${cardId ?? 'new'}`;
}

function isForm(value: unknown): value is CardFormValues {
  if (!value || typeof value !== 'object') return false;
  const form = value as Partial<CardFormValues>;
  return (
    typeof form.title === 'string' &&
    typeof form.purpose === 'string' &&
    typeof form.destination === 'string' &&
    typeof form.dateText === 'string' &&
    typeof form.estimatedMinutes === 'string' &&
    Array.isArray(form.prepItems) &&
    Array.isArray(form.steps) &&
    form.steps.every(
      (step) =>
        step &&
        typeof step.id === 'string' &&
        typeof step.title === 'string' &&
        typeof step.hint === 'string' &&
        typeof step.detailHint === 'string' &&
        (step.photo === undefined || typeof step.photo === 'string'),
    ) &&
    typeof form.contactName === 'string' &&
    typeof form.contactRelation === 'string' &&
    typeof form.contactPhone === 'string' &&
    typeof form.closing === 'string'
  );
}

export function loadCardDraft(key: string): CardFormValues | null {
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredDraft>;
    return isForm(parsed.form) ? parsed.form : null;
  } catch {
    return null;
  }
}

export function saveCardDraft(key: string, form: CardFormValues): void {
  try {
    const draft: StoredDraft = { savedAt: Date.now(), form };
    window.sessionStorage.setItem(key, JSON.stringify(draft));
  } catch {
    // 草稿恢复是额外保护，写入失败不影响编辑
  }
}

export function clearCardDraft(key: string): void {
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // 忽略不可用的会话存储
  }
}