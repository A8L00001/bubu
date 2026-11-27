// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { deleteCard, listCards } from '../../lib/storage';
import { ImportTemplateSheet } from './ImportTemplateSheet';

const templateText = '【这次我自己来 · 行动卡模板】\n标题：去银行办事\n步骤：\n1. 到窗口取号\n   提示：先找取号机';

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  deleteCard('__test_cleanup__');
});

describe('ImportTemplateSheet', () => {
  it('persists the imported card before clearing input and reporting success', () => {
    const onImported = vi.fn();
    render(<ImportTemplateSheet open onClose={vi.fn()} onImported={onImported} />);
    const input = screen.getByLabelText('模板内容') as HTMLTextAreaElement;
    fireEvent.change(input, { target: { value: templateText } });
    fireEvent.click(screen.getByRole('button', { name: '导入并继续编辑' }));

    expect(onImported).toHaveBeenCalledTimes(1);
    const card = listCards()[0];
    expect(card.title).toBe('去银行办事');
    expect(onImported).toHaveBeenCalledWith(card.id);
    expect(JSON.parse(window.localStorage.getItem('zcwl.cards.v1')!)[0].id).toBe(card.id);
    expect(input.value).toBe('');
  });

  it('retains input and reports failure without navigating or leaving temporary cards, then retries once', () => {
    const onImported = vi.fn();
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });
    render(<ImportTemplateSheet open onClose={vi.fn()} onImported={onImported} />);
    const input = screen.getByLabelText('模板内容') as HTMLTextAreaElement;
    fireEvent.change(input, { target: { value: templateText } });
    fireEvent.click(screen.getByRole('button', { name: '导入并继续编辑' }));

    expect(screen.getByRole('alert').textContent).toContain('模板还没有保存到本机');
    expect(input.value).toBe(templateText);
    expect(onImported).not.toHaveBeenCalled();
    expect(listCards()).toHaveLength(0);
    expect(window.localStorage.getItem('zcwl.cards.v1')).toBeNull();

    write.mockRestore();
    fireEvent.click(screen.getByRole('button', { name: '导入并继续编辑' }));
    expect(onImported).toHaveBeenCalledTimes(1);
    expect(listCards()).toHaveLength(1);
    expect(input.value).toBe('');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('retains invalid input and never writes a card', () => {
    const onImported = vi.fn();
    render(<ImportTemplateSheet open onClose={vi.fn()} onImported={onImported} />);
    const input = screen.getByLabelText('模板内容') as HTMLTextAreaElement;
    fireEvent.change(input, { target: { value: '不是模板' } });
    fireEvent.click(screen.getByRole('button', { name: '导入并继续编辑' }));
    expect(screen.getByRole('alert').textContent).toContain('没有找到卡片标题');
    expect(input.value).toBe('不是模板');
    expect(onImported).not.toHaveBeenCalled();
    expect(listCards()).toHaveLength(0);
  });
});
