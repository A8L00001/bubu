// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createDemoCard } from '../data/demo';
import { buildPortableCard, createCardLink } from '../lib/cardLink';
import { completeCardRun, deleteCard, isStoragePersistent, listCards, saveCard } from '../lib/storage';
import { ImportCardView } from './ImportCardView';

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  deleteCard('__test_cleanup__');
});

function demoPayload(): string {
  const { snapshot } = buildPortableCard(createDemoCard());
  const created = createCardLink(snapshot, 'https://example.com/');
  if (!created.ok) throw new Error(created.message);
  return created.url.split('?d=')[1];
}

describe('ImportCardView', () => {
  it('previews all shared content and imports only after confirmation', () => {
    const navigate = vi.fn();
    const data = demoPayload();
    render(<ImportCardView data={data} navigate={navigate} />);

    expect(screen.getByText('独立完成复诊报到')).toBeTruthy();
    expect(screen.queryByText(/这个链接暂时打不开/)).toBeNull();
    expect(screen.getByText(/不是加密/)).toBeTruthy();
    expect(screen.getByText(/不会和家人的手机实时同步/)).toBeTruthy();
    expect(screen.getByText(/没有包含照片、地点、预约时间、联系人电话和完成记录/)).toBeTruthy();
    expect(listCards()).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: /收下，开始/ }));

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate.mock.calls[0][0]).toMatch(/^\/run\//);
    const cards = listCards();
    expect(cards).toHaveLength(1);
    expect(cards[0].destination).toBe('');
    expect(cards[0].contact.phone).toBe('');
    expect(cards[0].steps.length).toBeGreaterThan(0);
  });

  it('shows a friendly message for invalid links without saving anything', () => {
    const navigate = vi.fn();
    render(<ImportCardView data="broken-link" navigate={navigate} />);

    expect(screen.getByText('这个链接暂时打不开')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('链接内容不完整');
    expect(listCards()).toHaveLength(0);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('does not navigate or leave an imported card when storage fails, and retries without duplicates', () => {
    const navigate = vi.fn();
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });
    render(<ImportCardView data={demoPayload()} navigate={navigate} />);
    fireEvent.click(screen.getByRole('button', { name: /收下，开始/ }));
    expect(screen.getByRole('alert').textContent).toContain('导入没有完成');
    expect(navigate).not.toHaveBeenCalled();
    expect(listCards()).toHaveLength(0);
    expect(window.localStorage.getItem('zcwl.cards.v1')).toBeNull();

    write.mockRestore();
    fireEvent.click(screen.getByRole('button', { name: /收下，开始/ }));
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(listCards()).toHaveLength(1);
  });

  it('uses the current import result instead of rolling it back due to another failed storage key', () => {
    const card = createDemoCard();
    saveCard(card);
    const originalSetItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === 'zcwl.completions.v1') throw new Error('quota exceeded');
      originalSetItem.call(this, key, value);
    });
    completeCardRun(card.id);
    expect(isStoragePersistent()).toBe(false);

    const navigate = vi.fn();
    render(<ImportCardView data={demoPayload()} navigate={navigate} />);
    fireEvent.click(screen.getByRole('button', { name: /收下，开始/ }));
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(listCards()).toHaveLength(2);
    expect(JSON.parse(window.localStorage.getItem('zcwl.cards.v1')!)).toHaveLength(2);
    expect(isStoragePersistent()).toBe(false);
  });
});