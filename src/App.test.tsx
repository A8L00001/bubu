// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from './App';
import { createDemoCard } from './data/demo';
import { draftKey, loadCardDraft } from './lib/draft';
import { completeCardRun, getCard, listCompletions, saveCard } from './lib/storage';

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.history.replaceState(null, '', '#/');
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
function changeRoute(path: string) {
  window.history.replaceState(null, '', `#${path}`);
  fireEvent(window, new HashChangeEvent('hashchange'));
}
function card(id: string, title: string) {
  const source = createDemoCard();
  return { ...source, id, title, isDemo: false, steps: source.steps.slice(0, 2) };
}

describe('resource-aware hash routing', () => {
  it('isolates editor state and drafts when switching cards without a reload', async () => {
    const a = card('route-a', '卡片甲');
    const b = card('route-b', '卡片乙');
    saveCard(a);
    saveCard(b);
    changeRoute(`/cards/${a.id}/edit`);
    render(<App />);
    fireEvent.change(screen.getByLabelText(/卡片名称/), { target: { value: '甲的草稿' } });
    changeRoute(`/cards/${b.id}/edit`);
    expect((screen.getByLabelText(/卡片名称/) as HTMLInputElement).value).toBe(b.title);
    expect(loadCardDraft(draftKey(a.id))?.title).toBe('甲的草稿');
    expect(loadCardDraft(draftKey(b.id))).toBeNull();
    fireEvent.change(screen.getByLabelText(/卡片名称/), { target: { value: '乙更新' } });
    fireEvent.click(screen.getByRole('button', { name: '保存卡片' }));
    await waitFor(() => expect(window.location.hash).toBe('#/cards'));
    expect(getCard(a.id)?.title).toBe(a.title);
    expect(getCard(b.id)?.title).toBe('乙更新');
  });

  it('starts a fresh form when switching between an existing card and a new card', () => {
    const existing = card('route-existing', '已有卡片');
    saveCard(existing);
    changeRoute(`/cards/${existing.id}/edit`);
    render(<App />);
    changeRoute('/cards/new');
    expect((screen.getByLabelText(/卡片名称/) as HTMLInputElement).value).toBe('');
    fireEvent.change(screen.getByLabelText(/卡片名称/), { target: { value: '新卡草稿' } });
    changeRoute(`/cards/${existing.id}/edit`);
    expect((screen.getByLabelText(/卡片名称/) as HTMLInputElement).value).toBe(existing.title);
  });

  it('loads the right card when switching intro and step routes', () => {
    const a = card('run-route-a', '卡片甲');
    const b = card('run-route-b', '卡片乙');
    a.steps[0].title = '甲第一步';
    b.steps[0].title = '乙第一步';
    saveCard(a);
    saveCard(b);
    changeRoute(`/run/${a.id}`);
    render(<App />);
    changeRoute(`/run/${b.id}`);
    expect(screen.getByRole('heading', { name: b.title })).toBeTruthy();
    changeRoute(`/run/${a.id}/step/0`);
    expect(screen.getByRole('heading', { name: '甲第一步' })).toBeTruthy();
    changeRoute(`/run/${b.id}/step/0`);
    expect(screen.getByRole('heading', { name: '乙第一步' })).toBeTruthy();
  });

  it('preserves difficult steps across real same-card step navigation', async () => {
    const current = card('route-progress', '进度卡');
    saveCard(current);
    changeRoute(`/run/${current.id}/step/0`);
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /需要帮助/ }));
    fireEvent.click(screen.getByRole('button', { name: '关闭' }));
    fireEvent.click(screen.getByRole('button', { name: /做完了，下一步/ }));
    await waitFor(() => expect(screen.getByRole('heading', { name: current.steps[1].title })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: '全部完成了' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: /你自己完成了/ })).toBeTruthy());
    expect(listCompletions(current.id)[0].difficultStepIndexes).toEqual([0]);
  });

  it('switches completion-record state without updating the previous record', () => {
    const current = card('route-records', '记录卡');
    saveCard(current);
    const first = completeCardRun(current.id)!;
    const second = completeCardRun(current.id)!;
    changeRoute(`/run/${current.id}/done?record=${first.id}`);
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: '挺顺利' }));
    changeRoute(`/run/${current.id}/done?record=${second.id}`);
    expect(screen.getByRole('button', { name: '挺顺利' }).getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: '有点紧张，但完成了' }));
    const records = listCompletions(current.id);
    expect(records.find((record) => record.id === first.id)?.feeling).toBe('smooth');
    expect(records.find((record) => record.id === second.id)?.feeling).toBe('nervous');
  });
});
