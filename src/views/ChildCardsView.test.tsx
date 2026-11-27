// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ToastProvider } from '../components/Toast';
import { createDemoCard } from '../data/demo';
import { completeCardRun, deleteCard, listCards, saveCard } from '../lib/storage';
import { ChildCardsView } from './ChildCardsView';

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  deleteCard('__test_cleanup__');
});

describe('ChildCardsView deletion', () => {
  it('asks for confirmation and removes the card and its local records', () => {
    const card = { ...createDemoCard(), isDemo: false };
    saveCard(card);
    completeCardRun(card.id);
    window.sessionStorage.setItem(`zcwl.cardDraft.v1.${card.id}`, '{"savedAt":1,"form":{}}');

    render(
      <ToastProvider>
        <ChildCardsView navigate={vi.fn()} />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: '删除行动卡' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('删除这张行动卡？')).toBeTruthy();
    expect(within(dialog).getByText(/无法恢复/)).toBeTruthy();

    fireEvent.click(within(dialog).getByRole('button', { name: /^删除$/ }));

    expect(screen.queryByRole('heading', { name: card.title })).toBeNull();
    expect(screen.getByText('行动卡已删除')).toBeTruthy();
    expect(listCards()).toHaveLength(0);
    expect(window.localStorage.getItem('zcwl.completions.v1')).toBe('[]');
    expect(window.sessionStorage.getItem(`zcwl.cardDraft.v1.${card.id}`)).toBeNull();
  });

  it.each(['zcwl.cards.v1', 'zcwl.completions.v1'])('shows failure and keeps the draft and retry action when %s cannot be deleted', (blockedKey) => {
    const card = { ...createDemoCard(), isDemo: false };
    saveCard(card);
    completeCardRun(card.id);
    const draftKey = `zcwl.cardDraft.v1.${card.id}`;
    window.sessionStorage.setItem(draftKey, 'keep this draft');
    const originalSetItem = Storage.prototype.setItem;
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === blockedKey) throw new Error('storage blocked');
      originalSetItem.call(this, key, value);
    });
    render(<ToastProvider><ChildCardsView navigate={vi.fn()} /></ToastProvider>);
    fireEvent.click(screen.getByRole('button', { name: '删除行动卡' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^删除$/ }));

    expect(screen.getByRole('alert').textContent).toContain('未能完全删除');
    expect(screen.queryByText('行动卡已删除')).toBeNull();
    expect(screen.getByRole('heading', { name: card.title })).toBeTruthy();
    expect(listCards()).toHaveLength(1);
    expect(window.sessionStorage.getItem(draftKey)).toBe('keep this draft');
    expect(JSON.parse(window.localStorage.getItem('zcwl.cards.v1')!)[0].id).toBe(card.id);

    write.mockRestore();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^删除$/ }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('行动卡已删除')).toBeTruthy();
    expect(window.localStorage.getItem('zcwl.cards.v1')).toBe('[]');
    expect(window.localStorage.getItem('zcwl.completions.v1')).toBe('[]');
    expect(window.sessionStorage.getItem(draftKey)).toBeNull();
  });
});