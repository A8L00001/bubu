// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import * as share from '../../lib/share';
import { ToastProvider } from '../../components/Toast';
import { createDemoCard } from '../../data/demo';
import type { ActionCard } from '../../types';
import { ShareTemplateSheet } from './ShareTemplateSheet';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderShare(card: ActionCard) {
  render(
    <ToastProvider>
      <ShareTemplateSheet card={card} open onClose={() => undefined} />
    </ToastProvider>,
  );
}

describe('ShareTemplateSheet', () => {
  it('shows the complete portable content and requires explicit confirmation', () => {
    const card = createDemoCard();
    renderShare(card);

    expect(screen.getByText('链接中包含的完整内容')).toBeTruthy();
    expect(screen.getByLabelText('链接中包含的完整内容')).toBeTruthy();
    expect(screen.getByText(/不会包含：照片、地点、预约时间、联系人、电话号码/)).toBeTruthy();
    expect(screen.queryByText(card.destination)).toBeNull();
    expect(screen.queryByText(card.contact.phone)).toBeNull();
    expect(screen.getByText(/自动检查只能发现常见电话/)).toBeTruthy();

    const copyButton = screen.getByRole('button', { name: /复制手机链接/ }) as HTMLButtonElement;
    expect(copyButton.disabled).toBe(true);

    fireEvent.click(screen.getByLabelText(/没有真实姓名、详细地址、电话/));
    expect(copyButton.disabled).toBe(true);
    fireEvent.click(screen.getByLabelText(/没有病情、诊断、检查结果或用药/));
    expect(copyButton.disabled).toBe(false);

    const link = screen.getByLabelText('行动卡链接') as HTMLTextAreaElement;
    expect(link.value).toContain('#/import?d=1.');
  });

  it('blocks link generation when free text contains a phone number', () => {
    const card = createDemoCard();
    card.steps[0] = {
      ...card.steps[0],
      hint: '找不到就问，可以打 139 1234 5678。',
    };
    renderShare(card);

    expect(screen.getByText(/发现 1 处疑似敏感信息，已停用手机链接/)).toBeTruthy();
    expect(screen.queryByLabelText('行动卡链接')).toBeNull();

    fireEvent.click(screen.getByLabelText(/没有真实姓名、详细地址、电话/));
    fireEvent.click(screen.getByLabelText(/没有病情、诊断、检查结果或用药/));
    const copyButton = screen.getByRole('button', { name: /复制手机链接/ }) as HTMLButtonElement;
    expect(copyButton.disabled).toBe(true);

    fireEvent.click(screen.getByRole('tab', { name: /文字模板/ }));
    expect(screen.getByText(/自动隐藏 1 处/)).toBeTruthy();
  });

  it.each([
    ['复诊13912345678', '13912345678', '复诊【电话已隐藏】-模板.txt'],
    ['复诊a@example.com', 'a@example.com', '复诊【邮箱已隐藏】-模板.txt'],
  ])('exports redacted content and filename for title %s', (title, sensitiveText, filename) => {
    const download = vi.spyOn(share, 'downloadTextFile').mockReturnValue(true);
    renderShare({ ...createDemoCard(), title });

    fireEvent.click(screen.getByRole('tab', { name: /文字模板/ }));
    fireEvent.click(screen.getByLabelText(/没有真实姓名、详细地址、电话/));
    fireEvent.click(screen.getByLabelText(/没有病情、诊断、检查结果或用药/));
    fireEvent.click(screen.getByRole('button', { name: '保存为文件' }));

    expect(download).toHaveBeenCalledTimes(1);
    const [content, exportedName] = download.mock.calls[0];
    expect(content).not.toContain(sensitiveText);
    expect(exportedName).toBe(filename);
    expect(exportedName).not.toContain(sensitiveText);
    expect(screen.getByText(/已导出为文本文件/)).toBeTruthy();
  });

  it('supports arrow-key navigation between tabs', () => {
    renderShare(createDemoCard());

    const linkTab = screen.getByRole('tab', { name: /手机链接/ });
    linkTab.focus();
    fireEvent.keyDown(linkTab, { key: 'ArrowRight' });

    const textTab = screen.getByRole('tab', { name: /文字模板/ });
    expect(textTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(textTab);

    fireEvent.keyDown(textTab, { key: 'ArrowLeft' });
    expect(linkTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(linkTab);
  });
});