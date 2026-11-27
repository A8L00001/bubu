// @vitest-environment jsdom
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createDemoCard } from '../../data/demo';
import { HelpSheet } from './HelpSheet';

afterEach(cleanup);

function HelpHarness() {
  const [open, setOpen] = useState(true);
  const card = createDemoCard(1);
  return (
    <>
      <button type="button">页面按钮</button>
      <HelpSheet
        open={open}
        onClose={() => setOpen(false)}
        card={card}
        step={card.steps[0]}
        stepIndex={0}
      />
    </>
  );
}

describe('HelpSheet progressive disclosure', () => {
  it('closes from the first level and from the keyboard without staying open', async () => {
    const first = render(<HelpHarness />);
    fireEvent.click(screen.getByRole('button', { name: /我再去试试/ }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    first.unmount();

    render(<HelpHarness />);
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
  it('walks from a light hint to the family contact without dialing demo numbers', () => {
    const card = createDemoCard(1);
    const step = card.steps[2];

    render(
      <HelpSheet
        open
        onClose={() => undefined}
        card={card}
        step={step}
        stepIndex={2}
      />,
    );

    expect(screen.getByText('这一步要做什么')).toBeTruthy();
    expect(screen.getByText(step.title)).toBeTruthy();
    expect(screen.getByText(step.hint)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /给我点提示/ }));
    expect(screen.getByText('再具体一点')).toBeTruthy();
    expect(screen.getByText(step.detailHint)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /我需要帮助/ }));
    expect(screen.getByText('可以联系')).toBeTruthy();
    expect(screen.getByText('小岚')).toBeTruthy();
    expect(screen.getByText(/不会自动发送/)).toBeTruthy();
    expect(screen.queryByRole('link', { name: /打电话/ })).toBeNull();
    expect(screen.getByText(/不会发起真实拨号/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /复制求助消息/ })).toBeTruthy();
    expect(screen.getByText(/第 3 步/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /返回上一条提示/ }));
    expect(screen.getByText('再具体一点')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /返回上一条提示/ }));
    expect(screen.getByText('这一步要做什么')).toBeTruthy();
    expect(screen.getByText(/第 1 级，共 3 级/)).toBeTruthy();
  });

  it('allows real saved contacts to open the phone dialer', () => {
    const card = {
      ...createDemoCard(1),
      isDemo: false,
      contact: { name: '小岚', relation: '女儿', phone: '139 1234 5678' },
    };

    render(
      <HelpSheet
        open
        onClose={() => undefined}
        card={card}
        step={card.steps[0]}
        stepIndex={0}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /给我点提示/ }));
    fireEvent.click(screen.getByRole('button', { name: /我需要帮助/ }));

    const callLink = screen.getByRole('link', { name: /给小岚打电话/ });
    expect(callLink.getAttribute('href')).toBe('tel:13912345678');
  });
});