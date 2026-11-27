// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ToastProvider } from '../components/Toast';
import { createDemoCard } from '../data/demo';
import { ChildEditorView } from '../views/ChildEditorView';
import { RunDoneView } from '../views/RunDoneView';
import { RunStepView } from '../views/RunStepView';
import {
  completeCardRun,
  deleteCard,
  getCard,
  isStoragePersistent,
  saveCardWithStatus,
  updateLastRun,
} from './storage';

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('storage blocked');
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  deleteCard('__test_cleanup__');
});

describe('storage failure handling', () => {
  it('keeps data available in memory but reports that it is not persistent', () => {
    const card = { ...createDemoCard(), id: 'storage-blocked-card' };
    const result = saveCardWithStatus(card);

    expect(result.persisted).toBe(false);
    expect(getCard(card.id)?.title).toBe(card.title);
    expect(isStoragePersistent()).toBe(false);
  });

  it('does not claim a card was saved when the browser rejects localStorage', async () => {
    const navigate = vi.fn();
    render(
      <ToastProvider>
        <ChildEditorView navigate={navigate} />
      </ToastProvider>,
    );

    fireEvent.change(screen.getByLabelText(/卡片名称/), {
      target: { value: '无法保存的卡片' },
    });
    fireEvent.change(screen.getAllByLabelText(/这一步做什么/)[0], {
      target: { value: '先到窗口' },
    });
    fireEvent.click(screen.getByRole('button', { name: /保存卡片/ }));

    await waitFor(() => {
      expect(screen.getByText(/浏览器没有允许保存/)).toBeTruthy();
    });
    expect(navigate).not.toHaveBeenCalled();
  });

  it('warns on the done page and preserves durable progress after only the completion write fails', () => {
    vi.restoreAllMocks();
    const card = { ...createDemoCard(), id: 'completion-blocked-card' };
    saveCardWithStatus(card);
    updateLastRun(card.id, 2);
    const originalSetItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === 'zcwl.completions.v1') throw new Error('quota exceeded');
      originalSetItem.call(this, key, value);
    });
    const record = completeCardRun(card.id)!;
    expect(record.persisted).toBe(false);
    expect(updateLastRun(card.id, 3)).toBe(true);

    render(<RunDoneView cardId={card.id} recordId={record.id} navigate={vi.fn()} />);
    expect(screen.getByText('未长期保存')).toBeTruthy();
    expect(screen.queryByText('已保存')).toBeNull();
    expect(screen.getByRole('alert').textContent).toContain('完成记录刷新后会丢失');
    expect(window.localStorage.getItem('zcwl.completions.v1')).toBeNull();
    expect(JSON.parse(window.localStorage.getItem('zcwl.cards.v1')!)[0].lastRun.stepIndex).toBe(3);
  });

  it('does not put an undurable completion record id in the done URL', () => {
    const card = {
      ...createDemoCard(),
      id: 'completion-blocked-step-card',
      steps: createDemoCard().steps.slice(0, 1),
    };
    saveCardWithStatus(card);
    updateLastRun(card.id, 0);
    const navigate = vi.fn();

    render(<RunStepView cardId={card.id} index={0} navigate={navigate} />);
    fireEvent.click(screen.getByRole('button', { name: /全部完成了/ }));

    expect(navigate).toHaveBeenCalledWith(`/run/${card.id}/done`);
    expect(navigate.mock.calls.some((call) => String(call[0]).includes('record='))).toBe(false);
  });

  it('warns on the done page when no durable record id is available', () => {
    const card = { ...createDemoCard(), id: 'done-without-record-card' };
    saveCardWithStatus(card);

    render(<RunDoneView cardId={card.id} navigate={vi.fn()} />);

    expect(screen.getByRole('alert').textContent).toContain('完成记录刷新后会丢失');
  });
});