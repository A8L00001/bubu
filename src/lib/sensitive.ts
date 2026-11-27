export const SENSITIVE_PATTERNS = [
  {
    kind: 'phone',
    pattern: /(?<!\d)(?:\+?86[\s-]?)?1[3-9](?:[\s-]?\d){9}(?!\d)/g,
    token: '【电话已隐藏】',
  },
  {
    kind: 'landline',
    pattern: /(?<!\d)0\d{2,3}[\s-]?\d{7,8}(?!\d)/g,
    token: '【号码已隐藏】',
  },
  {
    kind: 'id',
    pattern: /(?<!\d)\d{17}[\dXx](?!\d)/g,
    token: '【证件号已隐藏】',
  },
  {
    kind: 'email',
    pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
    token: '【邮箱已隐藏】',
  },
] as const;

export type SensitiveKind = (typeof SENSITIVE_PATTERNS)[number]['kind'];

export const SENSITIVE_KIND_LABELS: Record<SensitiveKind, string> = {
  phone: '手机号',
  landline: '固定电话',
  id: '证件号',
  email: '邮箱',
};

export interface SensitiveHit {
  kind: SensitiveKind;
  count: number;
}

export function scanSensitiveText(values: string[]): SensitiveHit[] {
  const counts = new Map<SensitiveKind, number>();
  for (const value of values) {
    for (const { kind, pattern } of SENSITIVE_PATTERNS) {
      const matches = value.match(pattern);
      if (matches?.length) {
        counts.set(kind, (counts.get(kind) ?? 0) + matches.length);
      }
    }
  }
  return [...counts.entries()].map(([kind, count]) => ({ kind, count }));
}