// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createDemoCard } from '../data/demo';
import { completeCardRun, getCard, listCompletions, saveCard, updateLastRun } from '../lib/storage';
import { RunIntroView } from './RunIntroView';
import { RunStepView } from './RunStepView';

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('elder run flow', () => {
  it('resumes from the saved step instead of restarting', () => {
    const card = createDemoCard(1);
    saveCard(card);
    updateLastRun(card.id, 2, [0]);
    const navigate = vi.fn();

    render(<RunIntroView cardId={card.id} navigate={navigate} />);

    expect(screen.getByText(/上次停在第 3 步/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /继续做第 3 步/ }));

    expect(navigate).toHaveBeenCalledWith(`/run/${card.id}/step/2`);
    expect(getCard(card.id)?.lastRun?.stepIndex).toBe(2);
    expect(getCard(card.id)?.lastRun?.difficultStepIndexes).toEqual([0]);
  });

  it('advances, then records completion from the last step', () => {
    const base = createDemoCard(1);
    const card = { ...base, steps: base.steps.slice(0, 2) };
    saveCard(card);
    const navigate = vi.fn();

    const first = render(
      <RunStepView cardId={card.id} index={0} navigate={navigate} />,
    );
    expect(screen.getByRole('heading', { name: card.steps[0].title })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /做完了，下一步/ }));
    expect(navigate).toHaveBeenCalledWith(`/run/${card.id}/step/1`);
    expect(getCard(card.id)?.lastRun?.stepIndex).toBe(1);

    first.unmount();
    render(<RunStepView cardId={card.id} index={1} navigate={navigate} />);
    fireEvent.click(screen.getByRole('button', { name: /全部完成了/ }));

    expect(navigate).toHaveBeenCalledWith(
      expect.stringMatching(new RegExp(`^/run/${card.id}/done\\?record=`)),
    );
    expect(listCompletions(card.id)).toHaveLength(1);
    expect(getCard(card.id)?.lastRun).toBeUndefined();
  });

  it('clears difficult-step markers when restarting from the first step', () => {
    const base = createDemoCard(1);
    const card = { ...base, steps: base.steps.slice(0, 3) };
    saveCard(card);
    updateLastRun(card.id, 2, [0, 2]);
    const navigate = vi.fn();

    render(<RunIntroView cardId={card.id} navigate={navigate} />);
    fireEvent.click(screen.getByRole('button', { name: /从第一步重新开始/ }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: '从第一步开始' }));

    expect(navigate).toHaveBeenCalledWith(`/run/${card.id}/step/0`);
    expect(getCard(card.id)?.lastRun?.stepIndex).toBe(0);
    expect(getCard(card.id)?.lastRun?.difficultStepIndexes).toBeUndefined();
  });

  it('redirects a completed step back to its existing completion record', () => {
    const base = createDemoCard(1);
    const card = { ...base, steps: base.steps.slice(0, 2) };
    saveCard(card);
    updateLastRun(card.id, 1);
    const completion = completeCardRun(card.id)!;
    expect(completion.persisted).toBe(true);
    const navigate = vi.fn();

    render(<RunStepView cardId={card.id} index={1} navigate={navigate} />);
    fireEvent.click(screen.getByRole('button', { name: /全部完成了/ }));

    expect(navigate).toHaveBeenCalledWith(
      `/run/${card.id}/done?record=${completion.id}`,
      { replace: true },
    );
    expect(listCompletions(card.id)).toHaveLength(1);
    expect(getCard(card.id)?.lastRun).toBeUndefined();
  });
});