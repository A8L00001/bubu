// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createDemoCard } from '../data/demo';
import { completeCardRun, listCompletions, saveCard } from '../lib/storage';
import { RunDoneView } from './RunDoneView';

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
});

describe('RunDoneView', () => {
  it('shows self-confirmed completion, allows reviewing, and records difficult steps', () => {
    const card = createDemoCard(1);
    saveCard(card);
    const record = completeCardRun(card.id, [0]);
    const navigate = vi.fn();

    render(<RunDoneView cardId={card.id} recordId={record?.id} navigate={navigate} />);

    expect(screen.getByRole('heading', { name: /你自己完成了/ })).toBeTruthy();
    expect(screen.getByText(`你确认完成 ${card.steps.length} 个步骤`)).toBeTruthy();
    expect(screen.getByText(/不代表医院业务已实际办结/)).toBeTruthy();

    const first = screen.getByRole('button', { name: new RegExp(`第 1 步.*${card.steps[0].title}`) });
    const second = screen.getByRole('button', { name: new RegExp(`第 2 步.*${card.steps[1].title}`) });
    expect(first.getAttribute('aria-pressed')).toBe('true');
    expect(second.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(second);
    expect(second.getAttribute('aria-pressed')).toBe('true');
    expect(listCompletions(card.id)[0].difficultStepIndexes).toEqual([0, 1]);

    fireEvent.click(screen.getByRole('button', { name: /再看一遍这张卡/ }));
    expect(navigate).toHaveBeenCalledWith(`/run/${card.id}`);
  });
});