import { describe, expect, it } from 'vitest';
import { createDemoCard } from '../data/demo';
import { canDialContact, isPlaceholderPhone } from './contact';

function cardWithPhone(phone: string, isDemo = false) {
  return {
    isDemo,
    contact: { name: '小岚', relation: '女儿', phone },
  };
}

describe('contact dial protection', () => {
  it('never dials demo cards or placeholder numbers', () => {
    expect(canDialContact(cardWithPhone('13912345678', true))).toBe(false);
    expect(canDialContact(cardWithPhone('13800000000'))).toBe(false);
    expect(canDialContact(cardWithPhone('11111111111'))).toBe(false);
    expect(canDialContact(createDemoCard())).toBe(false);
  });

  it('recognises repeated-digit placeholders', () => {
    expect(isPlaceholderPhone('138 0000 0000')).toBe(true);
    expect(isPlaceholderPhone('00000')).toBe(true);
    expect(isPlaceholderPhone('13912345678')).toBe(false);
  });

  it('allows realistic saved phone numbers only', () => {
    expect(canDialContact(cardWithPhone('13912345678'))).toBe(true);
    expect(canDialContact(cardWithPhone('+86 139 1234 5678'))).toBe(true);
    expect(canDialContact(cardWithPhone('123'))).toBe(false);
    expect(canDialContact(cardWithPhone('1'.repeat(16)))).toBe(false);
  });
});