import type { ActionCard, SharedTemplate } from '../types';
import { SENSITIVE_PATTERNS } from './sensitive';

export const MAX_TEMPLATE_TEXT_LENGTH = 20_000;

function charLength(value: string): number {
  return Array.from(value).length;
}

export function redactSensitive(text: string): { text: string; count: number } {
  let output = text;
  let count = 0;

  for (const { pattern, token } of SENSITIVE_PATTERNS) {
    const matches = output.match(pattern);
    if (matches) {
      count += matches.length;
      output = output.replace(pattern, token);
    }
  }

  return { text: output, count };
}

function clean(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

export function buildSharedTemplate(card: ActionCard): {
  template: SharedTemplate;
  redactedCount: number;
} {
  let redactedCount = 0;
  const safe = (value: string): string => {
    const result = redactSensitive(clean(value));
    redactedCount += result.count;
    return result.text;
  };

  const template: SharedTemplate = {
    kind: 'zcwl-template',
    version: 1,
    title: safe(card.title),
    purpose: safe(card.purpose),
    prepItems: card.prepItems.map(safe).filter(Boolean),
    steps: card.steps.map((step) => ({
      title: safe(step.title),
      hint: safe(step.hint),
      detailHint: safe(step.detailHint),
    })),
    closing: safe(card.closing),
    sharedAt: new Date().toISOString(),
  };

  return { template, redactedCount };
}

const TEMPLATE_HEADER = '【这次我自己来 · 行动卡模板】';
const DISCLAIMER = '【仅作事务提醒，不含医疗建议，也不代表真实医院流程。分享前请确认没有个人信息。】';

export function serializeTemplate(template: SharedTemplate): string {
  const lines: string[] = [TEMPLATE_HEADER, `标题：${template.title}`];

  if (template.purpose) lines.push(`用途：${template.purpose}`);

  if (template.prepItems.length > 0) {
    lines.push('准备：');
    for (const item of template.prepItems) lines.push(`- ${item}`);
  }

  lines.push('步骤：');
  template.steps.forEach((step, index) => {
    lines.push(`${index + 1}. ${step.title}`);
    if (step.hint) lines.push(`   提示：${step.hint}`);
    if (step.detailHint) lines.push(`   详细：${step.detailHint}`);
  });

  if (template.closing) {
    lines.push('完成：');
    lines.push(template.closing);
  }

  lines.push(DISCLAIMER);
  return lines.join('\n');
}

export type ParseTemplateResult =
  | { ok: true; template: SharedTemplate }
  | { ok: false; error: string };

export function parseTemplate(text: string): ParseTemplateResult {
  if (text.length > MAX_TEMPLATE_TEXT_LENGTH) {
    return {
      ok: false,
      error: `模板内容超过 ${MAX_TEMPLATE_TEXT_LENGTH} 个字符，请确认粘贴的内容是否正确。`,
    };
  }

  const raw = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const lines = raw.split('\n').map((line) => line.trim()).filter(Boolean);
  // Remove only the generated footer, not bracketed user content in the closing section.
  if (lines.at(-1) === DISCLAIMER) lines.pop();

  let title = '';
  let purpose = '';
  let closing = '';
  let section: 'none' | 'prep' | 'steps' | 'closing' = 'none';
  let currentStep: { title: string; hint: string; detailHint: string } | null = null;
  const prepItems: string[] = [];
  const steps: Array<{ title: string; hint: string; detailHint: string }> = [];

  const finishStep = () => {
    if (currentStep && currentStep.title.trim()) {
      steps.push({
        title: clean(currentStep.title),
        hint: clean(currentStep.hint),
        detailHint: clean(currentStep.detailHint),
      });
    }
    currentStep = null;
  };

  for (const line of lines) {
    // Once completion starts, section labels and brackets are ordinary user text.
    if (section === 'closing') {
      if (!closing) closing = clean(line);
      continue;
    }

    if (section === 'none') {
      if (line === TEMPLATE_HEADER) continue;

      const titleMatch = line.match(/^标题[:：]\s*(.+)$/);
      if (titleMatch) {
        title = clean(titleMatch[1]);
        continue;
      }

      const purposeMatch = line.match(/^用途[:：]\s*(.+)$/);
      if (purposeMatch) {
        purpose = clean(purposeMatch[1]);
        continue;
      }

      if (/^准备[:：]?$/.test(line)) {
        section = 'prep';
        continue;
      }
    }

    if ((section === 'none' || section === 'prep') && /^步骤[:：]?$/.test(line)) {
      section = 'steps';
      continue;
    }

    const closingMatch = line.match(/^完成[:：]\s*(.*)$/);
    if (section === 'steps' && closingMatch) {
      finishStep();
      section = 'closing';
      closing = clean(closingMatch[1]);
      continue;
    }

    if (section === 'prep') {
      const itemMatch = line.match(/^[-•·]\s*(.+)$/);
      if (itemMatch) prepItems.push(clean(itemMatch[1]));
      continue;
    }

    if (section === 'steps') {
      const stepMatch = line.match(/^\d+[.、)]\s*(.+)$/);
      if (stepMatch) {
        finishStep();
        currentStep = { title: stepMatch[1], hint: '', detailHint: '' };
        continue;
      }

      const hintMatch = line.match(/^(?:提示|轻提示)[:：]\s*(.*)$/);
      if (hintMatch && currentStep) {
        currentStep.hint = hintMatch[1];
        continue;
      }

      const detailMatch = line.match(/^(?:详细|详细说明)[:：]\s*(.*)$/);
      if (detailMatch && currentStep) {
        currentStep.detailHint = detailMatch[1];
      }
    }
  }

  finishStep();

  if (!title) {
    return { ok: false, error: '没有找到卡片标题，请确认粘贴的是行动卡模板。' };
  }

  if (steps.length === 0) {
    return { ok: false, error: '没有找到行动步骤，请检查模板内容是否完整。' };
  }

  if (charLength(title) > 20) {
    return { ok: false, error: '卡片标题超过 20 个字，请精简后再导入。' };
  }
  if (charLength(purpose) > 120 || charLength(closing) > 120) {
    return { ok: false, error: '用途或结束语超过 120 个字，请精简后再导入。' };
  }
  if (prepItems.length > 8 || prepItems.some((item) => charLength(item) > 12)) {
    return { ok: false, error: '准备物品最多 8 项，每项不超过 12 个字。' };
  }
  if (steps.length > 10) {
    return { ok: false, error: '模板最多包含 10 个步骤。' };
  }
  for (const step of steps) {
    if (charLength(step.title) > 30) {
      return { ok: false, error: '有步骤标题超过 30 个字，请精简后再导入。' };
    }
    if (charLength(step.hint) > 140 || charLength(step.detailHint) > 240) {
      return { ok: false, error: '有步骤提示超过可导入长度，请精简后再导入。' };
    }
  }

  return {
    ok: true,
    template: {
      kind: 'zcwl-template',
      version: 1,
      title,
      purpose,
      prepItems,
      steps,
      closing,
      sharedAt: new Date().toISOString(),
    },
  };
}

export function templateFileName(title: string): string {
  const safeTitle = redactSensitive(title).text
    .replace(/[\\/:*?"<>|\s]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${safeTitle.slice(0, 30) || '行动卡模板'}-模板.txt`;
}

export function downloadTextFile(text: string, filename: string): boolean {
  try {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 回退到 execCommand
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand('copy');
    textarea.remove();
    return copied;
  } catch {
    return false;
  }
}

export function canUseSystemShare(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

export type ShareResult = 'shared' | 'copied' | 'canceled' | 'failed';

export async function shareText(title: string, text: string): Promise<ShareResult> {
  if (canUseSystemShare()) {
    try {
      await navigator.share({ title, text });
      return 'shared';
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return 'canceled';
    }
  }
  return (await copyText(text)) ? 'copied' : 'failed';
}