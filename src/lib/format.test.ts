import { describe, expect, it } from 'vitest';
import { remainingStepCount } from './format';

describe('progress wording', () => {
  it('counts the current step as still remaining', () => {
    expect(remainingStepCount(6, 0)).toBe(6);
    expect(remainingStepCount(6, 1)).toBe(5);
    expect(remainingStepCount(6, 5)).toBe(1);
  });

  it('never reports negative or out-of-range counts', () => {
    expect(remainingStepCount(6, 6)).toBe(0);
    expect(remainingStepCount(6, 99)).toBe(0);
    expect(remainingStepCount(6, -2)).toBe(6);
    expect(remainingStepCount(0, 0)).toBe(0);
    expect(remainingStepCount(Number.NaN, 1)).toBe(0);
    expect(remainingStepCount(4.8, 1.2)).toBe(3);
  });
});