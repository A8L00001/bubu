export interface CardValidationInput {
  title: string;
  steps: Array<{ id: string; title: string }>;
  contactPhone: string;
}

export interface CardValidationResult {
  valid: boolean;
  errors: {
    title?: string;
    steps?: string;
    stepTitles: Record<string, string>;
    phone?: string;
  };
}

export function charLength(value: string): number {
  return Array.from(value.trim()).length;
}

export function normalizePhone(value: string): string {
  return value.replace(/[^\d]/g, '');
}

export function validateCardForm(input: CardValidationInput): CardValidationResult {
  const errors: CardValidationResult['errors'] = { stepTitles: {} };
  const title = input.title.trim();

  if (!title) {
    errors.title = '给这张行动卡起个名字吧。';
  } else if (charLength(title) > 20) {
    errors.title = '标题请控制在 20 个字以内。';
  }

  if (input.steps.length === 0) {
    errors.steps = '至少添加一个步骤。';
  } else if (input.steps.length > 10) {
    errors.steps = '最多添加 10 个步骤。';
  }

  for (const step of input.steps) {
    const stepTitle = step.title.trim();
    if (!stepTitle) {
      errors.stepTitles[step.id] = '写清楚这一步要做什么。';
    } else if (charLength(stepTitle) > 30) {
      errors.stepTitles[step.id] = '步骤标题请控制在 30 个字以内。';
    }
  }

  const phone = normalizePhone(input.contactPhone);
  if (phone && (phone.length < 5 || phone.length > 15)) {
    errors.phone = '电话号码需为 5–15 位数字。';
  }

  const valid =
    !errors.title &&
    !errors.steps &&
    !errors.phone &&
    Object.keys(errors.stepTitles).length === 0;

  return { valid, errors };
}