// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ElderPreview } from './ElderPreview';

afterEach(() => {
  cleanup();
});

const steps = [
  {
    title: '出门前，再检查一遍东西',
    hint: '医保卡、检查单、手机，确认都在包里。',
    detailHint: '先把东西放在门口鞋柜上，穿鞋时一件一件放进去。',
  },
  {
    title: '到门诊楼，找到导诊台',
    hint: '找穿工作马甲的工作人员。',
    detailHint: '找不到就问：“请问导诊台在哪里？”',
  },
];

describe('ElderPreview', () => {
  it('switches between steps and shows the detail hint', () => {
    render(<ElderPreview title="独立完成复诊报到" purpose="去医院复诊。" steps={steps} />);

    expect(screen.getByText('出门前，再检查一遍东西')).toBeTruthy();
    expect(screen.getByText(/先把东西放在门口鞋柜上/)).toBeTruthy();
    expect(screen.getByText(/具体提示/)).toBeTruthy();

    const prev = screen.getByRole('button', { name: '查看上一步' }) as HTMLButtonElement;
    const next = screen.getByRole('button', { name: '查看下一步' }) as HTMLButtonElement;
    expect(prev.disabled).toBe(true);
    expect(next.disabled).toBe(false);

    fireEvent.click(next);
    expect(screen.getByText('到门诊楼，找到导诊台')).toBeTruthy();
    expect(screen.getByText(/找不到就问/)).toBeTruthy();
    expect(prev.disabled).toBe(false);
    expect(next.disabled).toBe(true);

    fireEvent.click(prev);
    expect(screen.getByText('出门前，再检查一遍东西')).toBeTruthy();
  });

  it('shows a quiet note when no detail hint is filled', () => {
    render(
      <ElderPreview
        title="去银行取号"
        purpose=""
        steps={[{ title: '在取号机取号', hint: '', detailHint: '' }]}
      />,
    );

    expect(screen.getByText('还没填写具体提示')).toBeTruthy();
    expect(
      (screen.getByRole('button', { name: '查看下一步' }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });
});
