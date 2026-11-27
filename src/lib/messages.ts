import type { ActionCard, ActionStep, Feeling } from '../types';

export const FEELING_LABELS: Record<Feeling, string> = {
  smooth: '挺顺利',
  nervous: '有点紧张，但完成了',
  simpler: '下次想再简单一点',
};

export const FEELING_OPTIONS: Array<{ value: Feeling; label: string }> = [
  { value: 'smooth', label: '挺顺利' },
  { value: 'nervous', label: '有点紧张，但完成了' },
  { value: 'simpler', label: '下次想再简单一点' },
];

export const FALLBACK_HINT = '先停一下，看看周围有没有指示牌，或者穿制服的工作人员。';
export const FALLBACK_DETAIL =
  '可以找附近的护士或导诊员，把这张行动卡拿给他们看，请他们指一下路。';

export function fallbackHint(step: ActionStep): string {
  return step.hint.trim() || FALLBACK_HINT;
}

export function fallbackDetail(step: ActionStep): string {
  return step.detailHint.trim() || FALLBACK_DETAIL;
}

export function buildHelpMessage(card: ActionCard, step: ActionStep, stepIndex: number): string {
  return `我在做「${card.title}」的第 ${stepIndex + 1} 步「${step.title}」，遇到一点困难。方便的时候给我回个电话吧。`;
}

export function buildCompletionMessage(card: ActionCard, feeling: Feeling | null): string {
  const feelingText = feeling ? `现在感觉：${FEELING_LABELS[feeling]}。` : '';
  return `我完成了「${card.title}」！${feelingText}别担心，我自己办好了。`;
}