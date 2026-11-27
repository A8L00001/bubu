// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createDemoCard } from '../data/demo';
import { PhoneDemo } from './PhoneDemo';

const steps = createDemoCard(0).steps;

function mockMatchMedia(reduced: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockReturnValue({
      matches: reduced,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  mockMatchMedia(false);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function demoLabel(): string {
  return screen
    .getByRole('group', { name: /长辈模式的界面示例/ })
    .getAttribute('aria-label')!;
}

describe('PhoneDemo', () => {
  it('starts on step 2 and auto-advances about every 5s', () => {
    render(<PhoneDemo />);
    expect(demoLabel()).toContain('第 2 步');
    expect(demoLabel()).toContain(steps[1].title);

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(demoLabel()).toContain('第 3 步');

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(demoLabel()).toContain('第 4 步');
  });

  it('pauses the cycle while help is open and resumes 8s after returning', () => {
    render(<PhoneDemo />);
    fireEvent.click(screen.getByRole('button', { name: '需要帮助' }));
    expect(demoLabel()).toContain('帮助第 1 级');
    expect(screen.getByText('L1 · 轻提示')).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(12_000);
    });
    expect(demoLabel()).toContain('帮助第 1 级');

    fireEvent.click(screen.getByRole('button', { name: '返回步骤' }));
    const backLabel = demoLabel();
    expect(backLabel).toContain('第 2 步');

    act(() => {
      vi.advanceTimersByTime(7000);
    });
    expect(demoLabel()).toBe(backLabel);

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(demoLabel()).not.toBe(backLabel);
  });

  it('walks L1 → L2 → L3 with fictional contact content', () => {
    render(<PhoneDemo />);
    fireEvent.click(screen.getByRole('button', { name: '需要帮助' }));
    expect(screen.getByText('L1 · 轻提示')).toBeTruthy();
    expect(screen.getByText(/我来复诊报到/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '还是不清楚' }));
    expect(screen.getByText('L2 · 详细说明')).toBeTruthy();
    expect(screen.getByText(/听不清就请对方再说一遍/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '联系家人' }));
    expect(screen.getByText('L3 · 联系家人')).toBeTruthy();
    expect(screen.getByText('小岚')).toBeTruthy();
    expect(screen.getByRole('button', { name: '打电话' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '复制求助消息' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '打电话' }));
    expect(screen.getByText(/不会发起真实拨号/)).toBeTruthy();
    expect(screen.queryByRole('link', { name: /打电话/ })).toBeNull();
  });

  it('does not auto-advance under prefers-reduced-motion', () => {
    mockMatchMedia(true);
    render(<PhoneDemo />);
    act(() => {
      vi.advanceTimersByTime(12_000);
    });
    expect(demoLabel()).toContain('第 2 步');
  });

  it('changes steps through the manual controls and disables them at the ends', () => {
    render(<PhoneDemo />);
    const previous = screen.getByRole('button', { name: '查看上一步示例' });
    const next = screen.getByRole('button', { name: '查看下一步示例' });

    fireEvent.click(next);
    expect(demoLabel()).toContain('第 3 步');
    expect(demoLabel()).toContain(steps[2].title);

    fireEvent.click(previous);
    expect(demoLabel()).toContain('第 2 步');

    fireEvent.click(previous);
    expect(previous).toHaveProperty('disabled', true);
    expect(demoLabel()).toContain('第 1 步');

    for (let i = 0; i < steps.length - 1; i += 1) {
      fireEvent.click(next);
    }
    expect(next).toHaveProperty('disabled', true);
    expect(demoLabel()).toContain(`第 ${steps.length} 步`);
  });
});