import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildPortableCard } from './cardLink';
import { createDemoCard, DEMO_CARD_ID } from '../data/demo';
import {
  completeCardRun,
  deleteCard,
  ensureDemoSeed,
  getCard,
  importSharedCard,
  importSharedCardWithStatus,
  isSeeded,
  isStoragePersistent,
  listCards,
  listCompletions,
  restoreDemoCard,
  saveCard,
  saveCardWithStatus,
  updateCompletionDifficulties,
  updateCompletionFeeling,
  updateLastRun,
} from './storage';

class TestStorage {
  private store = new Map<string, string>();
  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
  clear(): void {
    this.store.clear();
  }
}

class FlakyStorage extends TestStorage {
  failNext = true;
  override setItem(key: string, value: string): void {
    if (this.failNext) {
      this.failNext = false;
      throw new Error('quota exceeded');
    }
    super.setItem(key, value);
  }
}

let storage: TestStorage;

beforeEach(() => {
  storage = new TestStorage();
  vi.stubGlobal('window', { localStorage: storage });
});

afterEach(() => {
  vi.restoreAllMocks();
  deleteCard('__test_cleanup__');
  vi.unstubAllGlobals();
});

describe('local card storage', () => {
  it('seeds the demo card exactly once', () => {
    ensureDemoSeed();
    expect(listCards()).toHaveLength(1);
    expect(getCard(DEMO_CARD_ID)?.title).toBe('独立完成复诊报到');
    expect(isSeeded()).toBe(true);

    deleteCard(DEMO_CARD_ID);
    ensureDemoSeed();
    expect(listCards()).toHaveLength(0);
  });

  it('restores the demo card on request', () => {
    const card = restoreDemoCard();
    expect(card.id).toBe(DEMO_CARD_ID);
    expect(getCard(DEMO_CARD_ID)).not.toBeNull();
  });

  it('saves, updates and deletes cards', () => {
    ensureDemoSeed();
    const card = getCard(DEMO_CARD_ID)!;
    updateLastRun(card.id, 2, [0, 0, 99]);
    expect(getCard(card.id)?.lastRun?.stepIndex).toBe(2);
    expect(getCard(card.id)?.lastRun?.difficultStepIndexes).toEqual([0]);

    updateLastRun(card.id, 3);
    expect(getCard(card.id)?.lastRun?.difficultStepIndexes).toEqual([0]);

    deleteCard(card.id);
    expect(getCard(card.id)).toBeNull();
  });

  it('tracks progress and completion records', () => {
    ensureDemoSeed();
    const card = getCard(DEMO_CARD_ID)!;
    updateLastRun(card.id, 4);

    const record = completeCardRun(card.id);
    expect(record).not.toBeNull();
    expect(record?.persisted).toBe(true);
    expect(getCard(card.id)?.lastRun).toBeUndefined();
    expect(listCompletions(card.id)).toHaveLength(1);

    updateCompletionFeeling(record!.id, 'smooth');
    expect(listCompletions(card.id)[0].feeling).toBe('smooth');
  });

  it('records and updates difficult steps within the card range', () => {
    ensureDemoSeed();
    const card = getCard(DEMO_CARD_ID)!;

    const record = completeCardRun(card.id, [4, 1, 4, 99]);
    expect(record?.difficultStepIndexes).toEqual([1, 4]);

    updateCompletionDifficulties(record!.id, [2, 2, 0, -3, 20]);
    expect(listCompletions(card.id)[0].difficultStepIndexes).toEqual([0, 2]);
  });

  it('removes completion records together with the card', () => {
    ensureDemoSeed();
    const card = getCard(DEMO_CARD_ID)!;
    completeCardRun(card.id);
    expect(listCompletions(card.id)).toHaveLength(1);

    deleteCard(card.id);
    expect(listCompletions(card.id)).toHaveLength(0);
  });

  it('imports a shared card as an independent local copy', () => {
    const source = createDemoCard();
    const { snapshot } = buildPortableCard(source);
    const imported = importSharedCard(snapshot);

    expect(imported.id).not.toBe(source.id);
    expect(imported.destination).toBe('');
    expect(imported.dateText).toBe('');
    expect(imported.estimatedMinutes).toBeNull();
    expect(imported.contact).toEqual({ name: '', relation: '', phone: '' });
    expect(imported.isDemo).toBeUndefined();
    expect(imported.steps).toHaveLength(source.steps.length);
    expect(imported.steps.map((step) => step.id)).not.toEqual(
      source.steps.map((step) => step.id),
    );
    expect(getCard(imported.id)?.title).toBe(source.title);

    updateLastRun(imported.id, 3);
    expect(getCard(imported.id)?.lastRun?.stepIndex).toBe(3);
    expect(getCard(source.id)).toBeNull();
  });

  it('survives corrupted storage', () => {
    storage.setItem('zcwl.cards.v1', '{not json');
    expect(listCards()).toEqual([]);
  });

  it('fills missing optional fields and drops unusable stored cards', () => {
    storage.setItem(
      'zcwl.cards.v1',
      JSON.stringify([
        {
          id: 'legacy-card',
          title: '旧版卡片',
          steps: [{ id: 'old-step', title: '到窗口办事' }],
          createdAt: 1,
          updatedAt: 2,
          lastRun: { stepIndex: 9, updatedAt: 3 },
        },
        { id: 'broken-card', title: '没有步骤', steps: [] },
        { id: 'bad-step-card', title: '坏步骤', steps: [{ id: 'bad-step' }] },
        'not-a-card',
      ]),
    );

    const cards = listCards();
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({
      id: 'legacy-card',
      title: '旧版卡片',
      purpose: '',
      destination: '',
      dateText: '',
      estimatedMinutes: null,
      prepItems: [],
      contact: { name: '', relation: '', phone: '' },
      closing: '',
    });
    expect(cards[0].steps[0]).toMatchObject({
      title: '到窗口办事',
      hint: '',
      detailHint: '',
    });
    expect(cards[0].lastRun).toBeUndefined();
  });

  it('keeps repeated imports as independent copies', () => {
    const { snapshot } = buildPortableCard(createDemoCard());
    const first = importSharedCard(snapshot);
    const second = importSharedCard(snapshot);

    expect(first.id).not.toBe(second.id);
    expect(listCards()).toHaveLength(2);
    expect(first.steps.map((step) => step.id)).not.toEqual(
      second.steps.map((step) => step.id),
    );

    updateLastRun(first.id, 2);
    expect(getCard(first.id)?.lastRun?.stepIndex).toBe(2);
    expect(getCard(second.id)?.lastRun).toBeUndefined();
  });

  it('keeps compressed step photos and ignores unsafe photo values', () => {
    const photo = 'data:image/jpeg;base64,AAAA';
    const card = createDemoCard();
    card.steps[0] = { ...card.steps[0], photo };
    card.steps[1] = { ...card.steps[1], photo: 'https://example.com/photo.jpg' };
    saveCard(card);

    const stored = getCard(card.id);
    expect(stored?.steps[0].photo).toBe(photo);
    expect(stored?.steps[1].photo).toBeUndefined();
  });

  it('caps the total photo size kept for one card', () => {
    const photo = 'data:image/jpeg;base64,' + 'A'.repeat(450_000);
    const card = createDemoCard();
    card.steps = card.steps.slice(0, 3).map((step) => ({ ...step, photo }));
    saveCard(card);

    const stored = getCard(card.id);
    expect(stored?.steps[0].photo).toBe(photo);
    expect(stored?.steps[1].photo).toBe(photo);
    expect(stored?.steps[2].photo).toBeUndefined();
  });

  it('normalizes completion records instead of trusting stored values', () => {
    storage.setItem(
      'zcwl.completions.v1',
      JSON.stringify([
        {
          id: 'record-1',
          cardId: 'card-1',
          cardTitle: 42,
          finishedAt: 100,
          feeling: 'unexpected',
          difficultStepIndexes: [3, 3, -1, 2.5, '4'],
        },
        { id: 'record-2', cardId: 'card-1', finishedAt: 'yesterday' },
      ]),
    );

    expect(listCompletions('card-1')).toEqual([
      {
        id: 'record-1',
        cardId: 'card-1',
        cardTitle: '',
        finishedAt: 100,
        feeling: null,
        difficultStepIndexes: [3],
      },
    ]);
  });

  it('clears the persistence failure flag after a later successful write', () => {
    const flaky = new FlakyStorage();
    vi.stubGlobal('window', { localStorage: flaky });
    const card = createDemoCard();

    expect(saveCardWithStatus(card).persisted).toBe(false);
    expect(isStoragePersistent()).toBe(false);

    expect(saveCardWithStatus(card).persisted).toBe(true);
    expect(isStoragePersistent()).toBe(true);
  });

  it('keeps completion failure visible across successful writes to another key and preserves progress', () => {
    const card = createDemoCard();
    saveCard(card);
    updateLastRun(card.id, 2, [1]);
    const originalSetItem = storage.setItem.bind(storage);
    const write = vi.spyOn(storage, 'setItem').mockImplementation((key, value) => {
      if (key === 'zcwl.completions.v1') throw new Error('quota exceeded');
      originalSetItem(key, value);
    });

    const record = completeCardRun(card.id, [1]);
    expect(record).not.toBeNull();
    expect(record?.persisted).toBe(false);
    expect(storage.getItem('zcwl.completions.v1')).toBeNull();
    expect(getCard(card.id)?.lastRun?.stepIndex).toBe(2);
    expect(JSON.parse(storage.getItem('zcwl.cards.v1')!)[0].lastRun.stepIndex).toBe(2);
    expect(updateLastRun(card.id, 3)).toBe(true);
    expect(isStoragePersistent()).toBe(false);
    expect(listCompletions(card.id)[0].id).toBe(record!.id);

    write.mockRestore();
    updateCompletionFeeling(record!.id, 'smooth');
    expect(isStoragePersistent()).toBe(true);
    expect(JSON.parse(storage.getItem('zcwl.completions.v1')!)[0].id).toBe(record!.id);
  });

  it('reports successful import separately from another key with pending data', () => {
    const card = createDemoCard();
    saveCard(card);
    updateLastRun(card.id, 1);
    const originalSetItem = storage.setItem.bind(storage);
    vi.spyOn(storage, 'setItem').mockImplementation((key, value) => {
      if (key === 'zcwl.completions.v1') throw new Error('quota exceeded');
      originalSetItem(key, value);
    });
    completeCardRun(card.id);

    const { snapshot } = buildPortableCard(card);
    const imported = importSharedCardWithStatus(snapshot, { keepInMemoryOnFailure: false });
    expect(imported.persisted).toBe(true);
    expect(getCard(imported.card.id)).not.toBeNull();
    expect(isStoragePersistent()).toBe(false);
  });

  it('can reject an import without creating a temporary card and retry without duplicates', () => {
    const { snapshot } = buildPortableCard(createDemoCard());
    const write = vi.spyOn(storage, 'setItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });
    const failed = importSharedCardWithStatus(snapshot, { keepInMemoryOnFailure: false });
    expect(failed.persisted).toBe(false);
    expect(getCard(failed.card.id)).toBeNull();
    expect(listCards()).toHaveLength(0);

    write.mockRestore();
    const retried = importSharedCardWithStatus(snapshot, { keepInMemoryOnFailure: false });
    expect(retried.persisted).toBe(true);
    expect(listCards()).toHaveLength(1);
    expect(isStoragePersistent()).toBe(true);
  });

  it('does not replace an existing memory fallback when an import opts out of staging', () => {
    const card = createDemoCard();
    const write = vi.spyOn(storage, 'setItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });
    expect(saveCardWithStatus(card).persisted).toBe(false);
    const { snapshot } = buildPortableCard(card);
    const failed = importSharedCardWithStatus(snapshot, { keepInMemoryOnFailure: false });
    expect(failed.persisted).toBe(false);
    expect(listCards().map((item) => item.id)).toEqual([card.id]);
    expect(getCard(failed.card.id)).toBeNull();
    expect(isStoragePersistent()).toBe(false);

    write.mockRestore();
    expect(saveCardWithStatus(card).persisted).toBe(true);
    expect(isStoragePersistent()).toBe(true);
  });

  it('reuses an unsaved completion record when the same run is retried', () => {
    const card = createDemoCard();
    saveCard(card);
    updateLastRun(card.id, 2);
    const originalSetItem = storage.setItem.bind(storage);
    const write = vi.spyOn(storage, 'setItem').mockImplementation((key, value) => {
      if (key === 'zcwl.completions.v1') throw new Error('quota exceeded');
      originalSetItem(key, value);
    });
    const first = completeCardRun(card.id, [1])!;
    const failedRetry = completeCardRun(card.id, [1, 2])!;
    expect(failedRetry.id).toBe(first.id);
    expect(failedRetry.difficultStepIndexes).toEqual([1, 2]);
    expect(listCompletions(card.id)).toHaveLength(1);
    expect(getCard(card.id)?.lastRun?.stepIndex).toBe(2);

    write.mockRestore();
    const savedRetry = completeCardRun(card.id, [1])!;
    expect(savedRetry.id).toBe(first.id);
    expect(listCompletions(card.id)).toHaveLength(1);
    expect(JSON.parse(storage.getItem('zcwl.completions.v1')!)).toHaveLength(1);
    expect(getCard(card.id)?.lastRun).toBeUndefined();
    expect(isStoragePersistent()).toBe(true);
  });

  it.each(['zcwl.cards.v1', 'zcwl.completions.v1'])('keeps a retryable card when deleting %s fails', (blockedKey) => {
    const card = createDemoCard();
    saveCard(card);
    completeCardRun(card.id);
    const originalSetItem = storage.setItem.bind(storage);
    const write = vi.spyOn(storage, 'setItem').mockImplementation((key, value) => {
      if (key === blockedKey) throw new Error('storage blocked');
      originalSetItem(key, value);
    });

    const failed = deleteCard(card.id);
    expect(failed.persisted).toBe(false);
    expect(failed.cardsDeleted).toBe(false);
    expect(failed.completionsDeleted).toBe(blockedKey === 'zcwl.cards.v1');
    expect(getCard(card.id)).not.toBeNull();
    expect(JSON.parse(storage.getItem('zcwl.cards.v1')!)[0].id).toBe(card.id);
    if (blockedKey === 'zcwl.completions.v1') {
      expect(listCompletions(card.id)).toHaveLength(1);
    }
    expect(isStoragePersistent()).toBe(false);

    write.mockRestore();
    expect(deleteCard(card.id)).toEqual({ persisted: true, cardsDeleted: true, completionsDeleted: true });
    expect(getCard(card.id)).toBeNull();
    expect(listCompletions(card.id)).toHaveLength(0);
    expect(isStoragePersistent()).toBe(true);
  });
});