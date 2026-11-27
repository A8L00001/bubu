import { describe, expect, it } from 'vitest';
import { validateCardForm } from './validation';

const base = {
  title: '去医院复诊',
  steps: [{ id: 's1', title: '到导诊台报到' }],
  contactPhone: '',
};

describe('validateCardForm', () => {
  it('accepts a minimal valid card', () => {
    const result = validateCardForm(base);
    expect(result.valid).toBe(true);
    expect(result.errors.title).toBeUndefined();
    expect(result.errors.steps).toBeUndefined();
  });

  it('requires a title and limits it to 20 characters', () => {
    expect(validateCardForm({ ...base, title: '   ' }).errors.title).toContain('名字');
    expect(validateCardForm({ ...base, title: '一'.repeat(21) }).errors.title).toContain('20');
    expect(validateCardForm({ ...base, title: '一'.repeat(20) }).valid).toBe(true);
  });

  it('requires at least one step and a title for each step', () => {
    expect(validateCardForm({ ...base, steps: [] }).errors.steps).toContain('至少');
    const result = validateCardForm({ ...base, steps: [{ id: 's1', title: '  ' }] });
    expect(result.errors.stepTitles.s1).toContain('这一步');
    expect(result.valid).toBe(false);
  });

  it('limits step titles to 30 characters', () => {
    const result = validateCardForm({
      ...base,
      steps: [{ id: 's1', title: '一'.repeat(31) }],
    });
    expect(result.errors.stepTitles.s1).toContain('30');
  });

  it('limits the card to 10 steps', () => {
    const steps = Array.from({ length: 11 }, (_, index) => ({
      id: `s${index}`,
      title: '走一步',
    }));
    expect(validateCardForm({ ...base, steps }).errors.steps).toContain('10');
  });

  it('accepts empty or valid phone numbers and rejects nonsense', () => {
    expect(validateCardForm(base).errors.phone).toBeUndefined();
    expect(validateCardForm({ ...base, contactPhone: '138 0000 0000' }).valid).toBe(true);
    expect(validateCardForm({ ...base, contactPhone: '12' }).errors.phone).toContain('5');
    expect(validateCardForm({ ...base, contactPhone: '1234567890123456' }).errors.phone).toContain(
      '5',
    );
  });
});