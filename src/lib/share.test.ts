import { describe, expect, it } from 'vitest';
import { createDemoCard } from '../data/demo';
import {
  buildSharedTemplate,
  MAX_TEMPLATE_TEXT_LENGTH,
  parseTemplate,
  redactSensitive,
  serializeTemplate,
  templateFileName,
} from './share';

const demo = createDemoCard(1_700_000_000_000);

describe('redactSensitive', () => {
  it('hides mobile numbers with spaces and landlines', () => {
    const result = redactSensitive('复诊号码 138 0000 0000，医院电话 010-12345678。');
    expect(result.count).toBe(2);
    expect(result.text).not.toContain('138');
    expect(result.text).not.toContain('12345678');
    expect(result.text).toContain('【电话已隐藏】');
    expect(result.text).toContain('【号码已隐藏】');
  });

  it('hides ID numbers and emails', () => {
    const result = redactSensitive('证件 110101199001011234，邮箱 someone@example.com');
    expect(result.count).toBe(2);
    expect(result.text).not.toContain('110101199001011234');
    expect(result.text).not.toContain('someone@example.com');
    expect(result.text).toContain('【证件号已隐藏】');
    expect(result.text).toContain('【邮箱已隐藏】');
  });

  it('keeps ordinary short numbers', () => {
    const result = redactSensitive('坐 3 路车，到 2 号门。');
    expect(result.count).toBe(0);
    expect(result.text).toBe('坐 3 路车，到 2 号门。');
  });
});

describe('shared template', () => {
  it('excludes location, time, contact and progress', () => {
    const { template } = buildSharedTemplate({
      ...demo,
      lastRun: { stepIndex: 2, updatedAt: 1 },
    });
    const text = serializeTemplate(template);

    expect(text).not.toContain(demo.destination);
    expect(text).not.toContain(demo.dateText);
    expect(text).not.toContain(demo.contact.name);
    expect(text).not.toContain(demo.contact.phone);
    expect(text).not.toContain('第 3 步');
    expect(text).toContain('不含医疗建议');
  });

  it('redacts numbers typed into free text and reports the count', () => {
    const custom = {
      ...demo,
      title: '复诊 138 0000 0000',
      steps: [
        {
          ...demo.steps[0],
          hint: '打 010-12345678，或发邮件到 someone@example.com，再坐 3 路车。',
        },
      ],
    };
    const { template, redactedCount } = buildSharedTemplate(custom);
    const text = serializeTemplate(template);

    expect(redactedCount).toBe(3);
    expect(text).not.toContain('138 0000 0000');
    expect(text).not.toContain('010-12345678');
    expect(text).not.toContain('someone@example.com');
    expect(text).toContain('3 路车');
  });

  it('round-trips through readable text', () => {
    const { template } = buildSharedTemplate(demo);
    const parsed = parseTemplate(serializeTemplate(template));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.template.title).toBe(template.title);
    expect(parsed.template.purpose).toBe(template.purpose);
    expect(parsed.template.prepItems).toEqual(template.prepItems);
    expect(parsed.template.steps).toEqual(template.steps);
    expect(parsed.template.closing).toBe(template.closing);
  });

  it.each([
    '【你已经很棒了】',
    '（你已经很棒了）',
    '标题：你很棒',
    '用途：今天自己完成了',
    '准备：',
    '准备：明天也可以自己来',
    '步骤：',
    '步骤：一步一步来',
    '完成：',
    '完成：你很棒',
    '标题:你很棒',
    '用途:你很棒',
    '准备',
    '步骤',
    '完成',
    '【这次我自己来 · 行动卡模板】',
    '【仅作事务提醒，不含医疗建议，也不代表真实医院流程。分享前请确认没有个人信息。】',
  ])('preserves closing text %s when round-tripping with BOM and CRLF', (closing) => {
    const { template } = buildSharedTemplate({ ...demo, closing });
    const text = '\uFEFF' + serializeTemplate(template).replace(/\n/g, '\r\n') + '\r\n';
    const parsed = parseTemplate(text);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.template).toMatchObject({
      title: template.title,
      purpose: template.purpose,
      prepItems: template.prepItems,
      steps: template.steps,
      closing: template.closing,
    });
  });

  it.each(['', '完成：你很棒'])('does not import the generated disclaimer into closing %s', (closing) => {
    const { template } = buildSharedTemplate({ ...demo, closing });
    const parsed = parseTemplate(serializeTemplate(template) + '\n\n');
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.template.closing).toBe(closing);
  });

  it('preserves inline closing content without reinterpreting labels or the footer', () => {
    const { template } = buildSharedTemplate({ ...demo, closing: '标题：你很棒' });
    const text = serializeTemplate(template).replace('完成：\n标题：你很棒', '完成：标题：你很棒');
    const parsed = parseTemplate(text);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.template.title).toBe(template.title);
    expect(parsed.template.closing).toBe(template.closing);
  });

  it('accepts templates with minimal hints and CRLF line endings', () => {
    const text = [
      '\uFEFF【这次我自己来 · 行动卡模板】',
      '标题：去银行取钱',
      '用途：取一点现金。',
      '准备：',
      '- 银行卡',
      '步骤：',
      '1. 到取号机取号',
      '   提示：不会就问大堂经理。',
      '2. 到柜台办理',
      '完成：',
      '做完了就回家。',
    ].join('\r\n');

    const parsed = parseTemplate(text);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.template.title).toBe('去银行取钱');
    expect(parsed.template.prepItems).toEqual(['银行卡']);
    expect(parsed.template.steps).toHaveLength(2);
    expect(parsed.template.steps[1].hint).toBe('');
    expect(parsed.template.closing).toBe('做完了就回家。');
  });

  it('builds a safe text filename', () => {
    expect(templateFileName('独立完成复诊报到')).toBe('独立完成复诊报到-模板.txt');
    expect(templateFileName('复诊/报到: 上午')).toBe('复诊-报到-上午-模板.txt');
    expect(templateFileName('   ')).toBe('行动卡模板-模板.txt');
  });

  it.each([
    ['复诊13912345678', '13912345678', '复诊【电话已隐藏】-模板.txt'],
    ['复诊a@example.com', 'a@example.com', '复诊【邮箱已隐藏】-模板.txt'],
    ['复诊110101199001011234', '110101199001011234', '复诊【证件号已隐藏】-模板.txt'],
  ])('redacts sensitive content in filename %s', (title, sensitiveText, filename) => {
    expect(templateFileName(title)).toBe(filename);
    expect(templateFileName(title)).not.toContain(sensitiveText);
  });

  it('rejects text without a title or steps', () => {
    expect(parseTemplate('随便一段文字').ok).toBe(false);
    const noSteps = parseTemplate('标题：只有标题\n用途：没有步骤');
    expect(noSteps.ok).toBe(false);
    if (!noSteps.ok) expect(noSteps.error).toContain('步骤');
  });

  it('rejects oversized pasted content and fields before creating a card', () => {
    const tooLong = parseTemplate('标'.repeat(MAX_TEMPLATE_TEXT_LENGTH + 1));
    expect(tooLong.ok).toBe(false);
    if (!tooLong.ok) expect(tooLong.error).toContain('字符');

    const title = parseTemplate('标题：' + '长'.repeat(21) + '\n步骤：\n1. 出门');
    expect(title.ok).toBe(false);
    if (!title.ok) expect(title.error).toContain('20');

    const prep = parseTemplate(
      ['标题：取药', '准备：', ...Array.from({ length: 9 }, (_, index) => `- 物品${index}`), '步骤：', '1. 出门'].join('\n'),
    );
    expect(prep.ok).toBe(false);
    if (!prep.ok) expect(prep.error).toContain('8');

    const stepTitle = parseTemplate('标题：取药\n步骤：\n1. ' + '步'.repeat(31));
    expect(stepTitle.ok).toBe(false);
    if (!stepTitle.ok) expect(stepTitle.error).toContain('30');

    const hint = parseTemplate('标题：取药\n步骤：\n1. 出门\n   提示：' + '示'.repeat(141));
    expect(hint.ok).toBe(false);
    if (!hint.ok) expect(hint.error).toContain('提示');
  });
});

describe('photo privacy', () => {
  it('keeps step photos out of shared templates and exported text', () => {
    const card = createDemoCard();
    card.steps[0] = {
      ...card.steps[0],
      photo: 'data:image/jpeg;base64,AAAA',
    };

    const { template } = buildSharedTemplate(card);
    expect('photo' in template.steps[0]).toBe(false);
    expect(serializeTemplate(template)).not.toContain('data:image');
  });
});