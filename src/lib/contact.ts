import type { ActionCard } from '../types';

const PLACEHOLDER_PHONES = new Set(['13800000000']);

function digitsOnly(phone: string): string {
  return phone.replace(/\D/g, '');
}

export function isPlaceholderPhone(phone: string): boolean {
  const digits = digitsOnly(phone);
  return PLACEHOLDER_PHONES.has(digits) || /^(\d)\1+$/.test(digits);
}

export function canDialContact(
  card: Pick<ActionCard, 'isDemo' | 'contact'>,
): boolean {
  const digits = digitsOnly(card.contact.phone);
  return (
    !card.isDemo &&
    digits.length >= 5 &&
    digits.length <= 15 &&
    !isPlaceholderPhone(card.contact.phone)
  );
}