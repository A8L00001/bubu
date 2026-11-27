import { createDemoCard, DEMO_CARD_ID } from '../data/demo';
import type {
  ActionCard,
  CompletionRecord,
  Feeling,
  PortableCardSnapshot,
} from '../types';
import { newId } from './id';
import { MAX_ACCEPTED_DATA_URL_LENGTH, MAX_CARD_PHOTO_LENGTH } from './photo';

const CARDS_KEY = 'zcwl.cards.v1';
const COMPLETIONS_KEY = 'zcwl.completions.v1';
const SEEDED_KEY = 'zcwl.seeded.v1';

const memory = new Map<string, string>();
const failedKeys = new Set<string>();
const pendingCompletionIds = new Map<string, string>();

export type CompletedCardRun = CompletionRecord & { persisted: boolean };

function readRaw(key: string): string | null {
  if (memory.has(key)) return memory.get(key) ?? null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    failedKeys.add(key);
    return null;
  }
}

function writeRaw(key: string, value: string, keepInMemoryOnFailure = true): boolean {
  try {
    window.localStorage.setItem(key, value);
    memory.delete(key);
    failedKeys.delete(key);
    return true;
  } catch {
    failedKeys.add(key);
    if (keepInMemoryOnFailure) memory.set(key, value);
    return false;
  }
}

function readJson<T>(key: string, fallback: T): T {
  const raw = readRaw(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function isStorageAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const probe = '__zcwl_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

export function isStoragePersistent(): boolean {
  return failedKeys.size === 0 && isStorageAvailable();
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function normalizeStoredCard(value: unknown): ActionCard | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<ActionCard>;
  if (typeof raw.id !== 'string' || !raw.id) return null;

  const stepIds = new Set<string>();
  let photoTotal = 0;
  const steps = (Array.isArray(raw.steps) ? raw.steps : [])
    .flatMap((candidate, index) => {
      if (!candidate || typeof candidate !== 'object') return [];
      const step = candidate as Partial<ActionCard['steps'][number]>;
      const title = text(step.title).trim();
      if (!title) return [];
      let id = text(step.id) || `s-${index}`;
      if (stepIds.has(id)) id = `${id}-${index}`;
      stepIds.add(id);
      const photo = text(step.photo);
      const keepPhoto =
        photo.startsWith('data:image/') &&
        photo.length <= MAX_ACCEPTED_DATA_URL_LENGTH &&
        photoTotal + photo.length <= MAX_CARD_PHOTO_LENGTH;
      if (keepPhoto) photoTotal += photo.length;
      return [{
        id,
        title,
        hint: text(step.hint),
        detailHint: text(step.detailHint),
        ...(keepPhoto ? { photo } : {}),
      }];
    })
    .slice(0, 10);
  if (steps.length === 0) return null;

  const createdAt = Number.isFinite(raw.createdAt) ? (raw.createdAt as number) : Date.now();
  const updatedAt = Number.isFinite(raw.updatedAt) ? (raw.updatedAt as number) : createdAt;
  const contact =
    raw.contact && typeof raw.contact === 'object'
      ? {
          name: text(raw.contact.name),
          relation: text(raw.contact.relation),
          phone: text(raw.contact.phone),
        }
      : { name: '', relation: '', phone: '' };
  const estimatedMinutes =
    typeof raw.estimatedMinutes === 'number' &&
    Number.isFinite(raw.estimatedMinutes) &&
    raw.estimatedMinutes > 0
      ? raw.estimatedMinutes
      : null;
  const prepItems = (Array.isArray(raw.prepItems) ? raw.prepItems : [])
    .filter((item): item is string => typeof item === 'string')
    .slice(0, 8);

  let lastRun: ActionCard['lastRun'];
  if (
    raw.lastRun &&
    typeof raw.lastRun === 'object' &&
    Number.isInteger(raw.lastRun.stepIndex) &&
    raw.lastRun.stepIndex >= 0 &&
    raw.lastRun.stepIndex < steps.length
  ) {
    const difficulties = normalizeDifficulties(raw.lastRun.difficultStepIndexes, steps.length);
    lastRun = {
      stepIndex: raw.lastRun.stepIndex,
      updatedAt: Number.isFinite(raw.lastRun.updatedAt) ? raw.lastRun.updatedAt : updatedAt,
      ...(difficulties.length > 0 ? { difficultStepIndexes: difficulties } : {}),
    };
  }

  return {
    version: 1,
    id: raw.id,
    title: text(raw.title).trim() || '未命名行动卡',
    purpose: text(raw.purpose),
    destination: text(raw.destination),
    dateText: text(raw.dateText),
    estimatedMinutes,
    prepItems,
    steps,
    contact,
    closing: text(raw.closing),
    ...(raw.isDemo === true ? { isDemo: true } : {}),
    createdAt,
    updatedAt,
    ...(lastRun ? { lastRun } : {}),
  };
}

export function listCards(): ActionCard[] {
  const cards = readJson<unknown>(CARDS_KEY, []);
  if (!Array.isArray(cards)) return [];
  return cards
    .map(normalizeStoredCard)
    .filter((card): card is ActionCard => card !== null)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getCard(id: string): ActionCard | null {
  return listCards().find((card) => card.id === id) ?? null;
}

export interface SaveCardOptions {
  keepInMemoryOnFailure?: boolean;
}

export function saveCardWithStatus(card: ActionCard, options: SaveCardOptions = {}): {
  card: ActionCard;
  persisted: boolean;
} {
  const cards = listCards().filter((item) => item.id !== card.id);
  const persisted = writeRaw(
    CARDS_KEY,
    JSON.stringify([card, ...cards]),
    options.keepInMemoryOnFailure ?? true,
  );
  return { card, persisted };
}

export function saveCard(card: ActionCard): ActionCard {
  return saveCardWithStatus(card).card;
}

export function importSharedCardWithStatus(
  snapshot: PortableCardSnapshot,
  options: SaveCardOptions = {},
): { card: ActionCard; persisted: boolean } {
  const now = Date.now();
  const card: ActionCard = {
    version: 1,
    id: newId(),
    title: snapshot.title,
    purpose: snapshot.purpose,
    destination: '',
    dateText: '',
    estimatedMinutes: null,
    prepItems: [...snapshot.prepItems],
    steps: snapshot.steps.map((step) => ({ ...step, id: newId('s') })),
    contact: { name: '', relation: '', phone: '' },
    closing: snapshot.closing,
    createdAt: now,
    updatedAt: now,
  };
  return saveCardWithStatus(card, options);
}

export function importSharedCard(snapshot: PortableCardSnapshot): ActionCard {
  return importSharedCardWithStatus(snapshot).card;
}

export function deleteCard(id: string): {
  persisted: boolean;
  cardsDeleted: boolean;
  completionsDeleted: boolean;
} {
  // Keep the card available for retry until its completion records are removed.
  const remaining = listCompletions().filter((record) => record.cardId !== id);
  const completionsDeleted = writeRaw(COMPLETIONS_KEY, JSON.stringify(remaining), false);
  if (!completionsDeleted) {
    return { persisted: false, cardsDeleted: false, completionsDeleted: false };
  }
  const cardsDeleted = writeRaw(
    CARDS_KEY,
    JSON.stringify(listCards().filter((card) => card.id !== id)),
    false,
  );
  if (cardsDeleted) pendingCompletionIds.delete(id);
  return { persisted: cardsDeleted, cardsDeleted, completionsDeleted };
}

export function updateLastRun(
  cardId: string,
  stepIndex: number,
  difficultStepIndexes?: number[],
): boolean {
  const card = getCard(cardId);
  if (!card) return false;
  const difficulties = normalizeDifficulties(
    difficultStepIndexes ?? card.lastRun?.difficultStepIndexes,
    card.steps.length,
  );
  return saveCardWithStatus({
    ...card,
    lastRun: {
      stepIndex,
      updatedAt: Date.now(),
      ...(difficulties.length > 0 ? { difficultStepIndexes: difficulties } : {}),
    },
  }).persisted;
}

export function clearLastRun(cardId: string): boolean {
  pendingCompletionIds.delete(cardId);
  const card = getCard(cardId);
  if (!card) return false;
  const rest = { ...card };
  delete rest.lastRun;
  return saveCardWithStatus(rest).persisted;
}

function normalizeCompletion(value: unknown): CompletionRecord | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<CompletionRecord>;
  if (typeof raw.id !== 'string' || !raw.id) return null;
  if (typeof raw.cardId !== 'string' || !raw.cardId) return null;
  if (typeof raw.finishedAt !== 'number' || !Number.isFinite(raw.finishedAt)) return null;
  const feeling =
    raw.feeling === 'smooth' || raw.feeling === 'nervous' || raw.feeling === 'simpler'
      ? raw.feeling
      : null;
  const difficulties = normalizeDifficulties(raw.difficultStepIndexes);
  return {
    id: raw.id,
    cardId: raw.cardId,
    cardTitle: text(raw.cardTitle),
    finishedAt: raw.finishedAt,
    feeling,
    ...(difficulties.length > 0 ? { difficultStepIndexes: difficulties } : {}),
  };
}

export function listCompletions(cardId?: string): CompletionRecord[] {
  const records = readJson<unknown>(COMPLETIONS_KEY, []);
  if (!Array.isArray(records)) return [];
  const valid = records
    .map(normalizeCompletion)
    .filter((record): record is CompletionRecord => record !== null);
  const scoped = cardId ? valid.filter((record) => record.cardId === cardId) : valid;
  return scoped.sort((a, b) => b.finishedAt - a.finishedAt);
}

function normalizeDifficulties(indexes: number[] | undefined, stepCount?: number): number[] {
  if (!Array.isArray(indexes)) return [];
  return [...new Set(
    indexes.filter(
      (index) =>
        Number.isInteger(index) &&
        index >= 0 &&
        (stepCount === undefined || index < stepCount),
    ),
  )].sort((a, b) => a - b);
}

function persistCompletions(records: CompletionRecord[]): boolean {
  const persisted = writeRaw(COMPLETIONS_KEY, JSON.stringify(records));
  if (persisted) {
    for (const [cardId, recordId] of pendingCompletionIds) {
      if (records.some((record) => record.id === recordId)) clearLastRun(cardId);
      pendingCompletionIds.delete(cardId);
    }
  }
  return persisted;
}

function addCompletion(
  cardId: string,
  cardTitle: string,
  feeling: Feeling | null,
  difficultStepIndexes: number[],
): { record: CompletionRecord; persisted: boolean } {
  const previousRecords = listCompletions();
  const pendingId = pendingCompletionIds.get(cardId);
  const existing = previousRecords.find((record) => record.id === pendingId && record.cardId === cardId);
  const record: CompletionRecord = existing
    ? {
        ...existing,
        difficultStepIndexes: normalizeDifficulties([
          ...(existing.difficultStepIndexes ?? []),
          ...difficultStepIndexes,
        ]),
      }
    : {
        id: newId('r'),
        cardId,
        cardTitle,
        finishedAt: Date.now(),
        feeling,
        difficultStepIndexes,
      };
  const records = existing
    ? previousRecords.map((item) => item.id === record.id ? record : item)
    : [record, ...previousRecords].slice(0, 50);
  const persisted = persistCompletions(records);
  if (!persisted) pendingCompletionIds.set(cardId, record.id);
  return { record, persisted };
}

export function completeCardRun(
  cardId: string,
  difficultStepIndexes: number[] = [],
): CompletedCardRun | null {
  const card = getCard(cardId);
  if (!card) return null;
  const { record, persisted } = addCompletion(
    card.id,
    card.title,
    null,
    normalizeDifficulties(difficultStepIndexes, card.steps.length),
  );
  // A failed completion write must not discard the progress that can recover it.
  if (persisted) clearLastRun(cardId);
  return { ...record, persisted };
}

export function updateCompletionFeeling(recordId: string, feeling: Feeling): void {
  const records = listCompletions().map((record) =>
    record.id === recordId ? { ...record, feeling } : record,
  );
  persistCompletions(records);
}

export function updateCompletionDifficulties(recordId: string, indexes: number[]): void {
  const current = listCompletions().find((record) => record.id === recordId);
  if (!current) return;
  const card = getCard(current.cardId);
  const difficultStepIndexes = normalizeDifficulties(indexes, card?.steps.length);
  const records = listCompletions().map((record) =>
    record.id === recordId ? { ...record, difficultStepIndexes } : record,
  );
  persistCompletions(records);
}

export function isSeeded(): boolean {
  return readRaw(SEEDED_KEY) === '1';
}

export function ensureDemoSeed(): void {
  if (isSeeded()) {
    const demo = getCard(DEMO_CARD_ID);
    const untouchedLegacyDemo =
      demo &&
      demo.isDemo &&
      demo.title === '去医院复诊' &&
      demo.updatedAt === demo.createdAt &&
      !demo.lastRun &&
      listCompletions(DEMO_CARD_ID).length === 0;
    if (untouchedLegacyDemo) {
      saveCard(createDemoCard(demo.createdAt));
    }
    return;
  }
  if (listCards().length === 0) {
    saveCard(createDemoCard());
  }
  writeRaw(SEEDED_KEY, '1');
}

export function restoreDemoCard(): ActionCard {
  const existing = getCard(DEMO_CARD_ID);
  if (existing) return existing;
  const card = createDemoCard();
  saveCard(card);
  return card;
}