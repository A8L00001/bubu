// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ToastProvider } from '../components/Toast';
import { createDemoCard } from '../data/demo';
import { draftKey, loadCardDraft } from '../lib/draft';
import { fileToPhoto, MAX_CARD_PHOTO_LENGTH, totalPhotoLength } from '../lib/photo';
import { getCard, listCards, saveCard } from '../lib/storage';
import type { CardFormValues } from '../types';
import { ChildEditorView } from './ChildEditorView';

vi.mock('../lib/photo', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/photo')>();
  return { ...actual, fileToPhoto: vi.fn() };
});

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderEditor(cardId: string | undefined, navigate = vi.fn()) {
  render(
    <ToastProvider>
      <ChildEditorView cardId={cardId} navigate={navigate} />
    </ToastProvider>,
  );
  return navigate;
}

describe('ChildEditorView', () => {
  it('creates and saves a card from the mobile form', async () => {
    const navigate = renderEditor(undefined);

    fireEvent.change(screen.getByLabelText(/卡片名称/), {
      target: { value: '去社区医院复诊' },
    });
    fireEvent.change(screen.getAllByLabelText(/这一步做什么/)[0], {
      target: { value: '到导诊台报到' },
    });
    fireEvent.click(screen.getByRole('button', { name: /保存卡片/ }));

    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/cards'));
    const cards = listCards();
    expect(cards).toHaveLength(1);
    expect(cards[0].title).toBe('去社区医院复诊');
    expect(cards[0].steps[0].title).toBe('到导诊台报到');
  });

  it('edits an existing card and keeps its id', async () => {
    const existing = { ...createDemoCard(), id: 'card-edit', isDemo: false };
    saveCard(existing);
    const navigate = renderEditor('card-edit');

    const titleInput = screen.getByLabelText(/卡片名称/);
    expect((titleInput as HTMLInputElement).value).toBe(existing.title);

    fireEvent.change(titleInput, { target: { value: '更新后的复诊卡' } });
    fireEvent.click(screen.getByRole('button', { name: /保存卡片/ }));

    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/cards'));
    expect(getCard('card-edit')?.title).toBe('更新后的复诊卡');
    expect(listCards()).toHaveLength(1);
  });

  it('restores unsaved work after leaving the editor', async () => {
    const navigate = vi.fn();
    const first = render(
      <ToastProvider>
        <ChildEditorView navigate={navigate} />
      </ToastProvider>,
    );

    fireEvent.change(screen.getByLabelText(/卡片名称/), {
      target: { value: '还没保存的草稿' },
    });

    await waitFor(() => {
      expect(loadCardDraft(draftKey())?.title).toBe('还没保存的草稿');
    });
    first.unmount();

    renderEditor(undefined, navigate);
    expect(screen.getByText(/已恢复上次没保存的编辑内容/)).toBeTruthy();
    expect(
      (screen.getByLabelText(/卡片名称/) as HTMLInputElement).value,
    ).toBe('还没保存的草稿');
  });

  it('focuses the first invalid field and marks it for assistive tech', async () => {
    renderEditor(undefined);

    fireEvent.click(screen.getByRole('button', { name: /保存卡片/ }));

    const title = screen.getByLabelText(/卡片名称/) as HTMLInputElement;
    await waitFor(() => expect(document.activeElement).toBe(title));
    expect(title.getAttribute('aria-invalid')).toBe('true');

    fireEvent.change(title, { target: { value: '补上标题' } });
    fireEvent.click(screen.getByRole('button', { name: /保存卡片/ }));

    const firstStep = screen.getAllByLabelText(/这一步做什么/)[0] as HTMLInputElement;
    await waitFor(() => expect(document.activeElement).toBe(firstStep));
    expect(firstStep.getAttribute('aria-invalid')).toBe('true');
  });

  it('offers undo after deleting a step', () => {
    const existing = {
      ...createDemoCard(),
      id: 'card-undo',
      isDemo: false,
      steps: createDemoCard().steps.slice(0, 2),
    };
    saveCard(existing);
    renderEditor('card-undo');

    expect(screen.getAllByLabelText(/这一步做什么/)).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: '删除第 1 步' }));

    expect(screen.getByText('已删除第 1 步')).toBeTruthy();
    expect(screen.getAllByLabelText(/这一步做什么/)).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: '撤销' }));
    expect(screen.getAllByLabelText(/这一步做什么/)).toHaveLength(2);
  });

  it('attaches a step photo and keeps it when saving', async () => {
    vi.mocked(fileToPhoto).mockResolvedValue('data:image/jpeg;base64,AAAA');
    const navigate = renderEditor(undefined);

    fireEvent.change(screen.getByLabelText(/卡片名称/), {
      target: { value: '带照片的卡' },
    });
    fireEvent.change(screen.getAllByLabelText(/这一步做什么/)[0], {
      target: { value: '看指示牌' },
    });
    fireEvent.change(screen.getByLabelText(/添加照片/), {
      target: { files: [new File(['x'], 'hint.png', { type: 'image/png' })] },
    });
    expect(await screen.findByAltText('第 1 步照片提示')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /保存卡片/ }));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/cards'));
    expect(listCards()[0].steps[0].photo).toBe('data:image/jpeg;base64,AAAA');
  });

  it('blocks saving when the restored draft exceeds the photo budget', async () => {
    const photo = 'data:image/jpeg;base64,' + 'A'.repeat(450_000);
    const form: CardFormValues = {
      title: '照片太多的卡',
      purpose: '',
      destination: '',
      dateText: '',
      estimatedMinutes: '',
      prepItems: [],
      steps: [
        { id: 's1', title: '第一步', hint: '', detailHint: '', photo },
        { id: 's2', title: '第二步', hint: '', detailHint: '', photo },
        { id: 's3', title: '第三步', hint: '', detailHint: '', photo },
      ],
      contactName: '',
      contactRelation: '',
      contactPhone: '',
      closing: '',
    };
    window.sessionStorage.setItem(
      draftKey(),
      JSON.stringify({ savedAt: Date.now(), form }),
    );
    const navigate = renderEditor(undefined);

    fireEvent.click(screen.getByRole('button', { name: /保存卡片/ }));

    expect(await screen.findByText(/照片总量超过本机保存上限/)).toBeTruthy();
    expect(navigate).not.toHaveBeenCalled();
    expect(listCards()).toHaveLength(0);
  });

  function pendingPhoto() {
    let resolve!: (photo: string) => void;
    const promise = new Promise<string>((done) => { resolve = done; });
    return { promise, resolve };
  }
  const upload = () => new File(['x'], 'hint.png', { type: 'image/png' });

  it('clears stale drafts when changes are manually reverted to the saved values', async () => {
    const existing = { ...createDemoCard(), id: 'reverted-draft' };
    saveCard(existing);
    const view = render(<ToastProvider><ChildEditorView cardId={existing.id} navigate={vi.fn()} /></ToastProvider>);
    fireEvent.change(screen.getByLabelText(/卡片名称/), { target: { value: '中途修改' } });
    await waitFor(() => expect(loadCardDraft(draftKey(existing.id))?.title).toBe('中途修改'));
    fireEvent.change(screen.getByLabelText(/卡片名称/), { target: { value: existing.title } });
    expect(loadCardDraft(draftKey(existing.id))).toBeNull();
    view.unmount();
    renderEditor(existing.id);
    expect((screen.getByLabelText(/卡片名称/) as HTMLInputElement).value).toBe(existing.title);
    expect(screen.queryByText(/已恢复上次没保存/)).toBeNull();
  });

  it('blocks saving and previewing while a photo is pending, including direct form submission', async () => {
    const pending = pendingPhoto();
    vi.mocked(fileToPhoto).mockReturnValueOnce(pending.promise);
    const navigate = renderEditor(undefined);
    fireEvent.change(screen.getByLabelText(/卡片名称/), { target: { value: '照片待处理' } });
    fireEvent.change(screen.getAllByLabelText(/这一步做什么/)[0], { target: { value: '看指示牌' } });
    fireEvent.change(screen.getByLabelText(/添加照片/), { target: { files: [upload()] } });
    expect((screen.getByRole('button', { name: '保存卡片' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: '保存并预览' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.submit(document.getElementById('card-form')!);
    expect(navigate).not.toHaveBeenCalled();
    expect(listCards()).toHaveLength(0);
    await act(async () => pending.resolve('data:image/jpeg;base64,NEW'));
    fireEvent.click(screen.getByRole('button', { name: '保存卡片' }));
    expect(listCards()[0].steps[0].photo).toBe('data:image/jpeg;base64,NEW');
    expect(navigate).toHaveBeenCalledWith('/cards');
  });

  it('does not resurrect a removed photo when an earlier replacement finishes', async () => {
    const source = createDemoCard();
    const existing = { ...source, id: 'cancel-replacement', steps: [{ ...source.steps[0], photo: 'data:image/jpeg;base64,OLD' }] };
    saveCard(existing);
    const pending = pendingPhoto();
    vi.mocked(fileToPhoto).mockReturnValueOnce(pending.promise);
    renderEditor(existing.id);
    fireEvent.change(screen.getByLabelText(/更换照片/), { target: { files: [upload()] } });
    fireEvent.click(screen.getByRole('button', { name: '移除照片' }));
    await act(async () => pending.resolve('data:image/jpeg;base64,NEW'));
    expect(screen.queryByAltText('第 1 步照片提示')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '保存卡片' }));
    expect(getCard(existing.id)?.steps[0].photo).toBeUndefined();
  });

  it('invalidates a removed step request even when that step is undone', async () => {
    const existing = { ...createDemoCard(), id: 'cancel-step', steps: createDemoCard().steps.slice(0, 2) };
    saveCard(existing);
    const pending = pendingPhoto();
    vi.mocked(fileToPhoto).mockReturnValueOnce(pending.promise);
    renderEditor(existing.id);
    fireEvent.change(screen.getAllByLabelText(/添加照片/)[0], { target: { files: [upload()] } });
    fireEvent.click(screen.getByRole('button', { name: '删除第 1 步' }));
    fireEvent.click(screen.getByRole('button', { name: '撤销' }));
    await act(async () => pending.resolve('data:image/jpeg;base64,STALE'));
    expect(screen.queryByAltText('第 1 步照片提示')).toBeNull();
  });

  it('keeps busy state for every pending step when photos finish out of order', async () => {
    const existing = { ...createDemoCard(), id: 'parallel-photos', steps: createDemoCard().steps.slice(0, 2) };
    saveCard(existing);
    const first = pendingPhoto();
    const second = pendingPhoto();
    vi.mocked(fileToPhoto).mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    renderEditor(existing.id);
    const inputs = screen.getAllByLabelText(/添加照片/);
    fireEvent.change(inputs[0], { target: { files: [upload()] } });
    fireEvent.change(inputs[1], { target: { files: [upload()] } });
    await act(async () => second.resolve('data:image/jpeg;base64,SECOND'));
    expect((inputs[0] as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: '保存卡片' }) as HTMLButtonElement).disabled).toBe(true);
    await act(async () => first.resolve('data:image/jpeg;base64,FIRST'));
    expect((screen.getByRole('button', { name: '保存卡片' }) as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: '保存卡片' }));
    expect(getCard(existing.id)?.steps.map((step) => step.photo)).toEqual([
      'data:image/jpeg;base64,FIRST', 'data:image/jpeg;base64,SECOND',
    ]);
  });

  it('enforces the combined photo budget when concurrent requests resolve together', async () => {
    const photo = 'data:image/jpeg;base64,' + 'A'.repeat(450_000);
    const source = createDemoCard();
    const existing = { ...source, id: 'parallel-budget', steps: source.steps.slice(0, 3) };
    existing.steps[0].photo = photo;
    saveCard(existing);
    const first = pendingPhoto();
    const second = pendingPhoto();
    vi.mocked(fileToPhoto).mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    renderEditor(existing.id);
    const inputs = screen.getAllByLabelText(/添加照片/);
    fireEvent.change(inputs[0], { target: { files: [upload()] } });
    fireEvent.change(inputs[1], { target: { files: [upload()] } });
    await act(async () => { first.resolve(photo); second.resolve(photo); });
    expect(screen.getByText(/照片总量太大/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '保存卡片' }));
    const saved = getCard(existing.id)!;
    expect(saved.steps.filter((step) => step.photo)).toHaveLength(2);
    expect(totalPhotoLength(saved.steps)).toBeLessThanOrEqual(MAX_CARD_PHOTO_LENGTH);
  });

  it('invalidates pending photos when replacing the whole form with an example', async () => {
    const pending = pendingPhoto();
    vi.mocked(fileToPhoto).mockReturnValueOnce(pending.promise);
    renderEditor(undefined);
    fireEvent.change(screen.getByLabelText(/添加照片/), { target: { files: [upload()] } });
    fireEvent.click(screen.getByRole('button', { name: '填入示例' }));
    await act(async () => pending.resolve('data:image/jpeg;base64,STALE'));
    expect(screen.queryByAltText('第 1 步照片提示')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '保存卡片' }));
    expect(listCards()[0].steps.every((step) => !step.photo)).toBe(true);
  });

  it('does not commit or toast a photo result after the editor unmounts', async () => {
    const source = createDemoCard();
    const existing = { ...source, id: 'unmounted-photo', steps: source.steps.slice(0, 1) };
    saveCard(existing);
    const pending = pendingPhoto();
    vi.mocked(fileToPhoto).mockReturnValueOnce(pending.promise);
    const view = render(<ToastProvider><ChildEditorView cardId={existing.id} navigate={vi.fn()} /></ToastProvider>);
    fireEvent.change(screen.getByLabelText(/添加照片/), { target: { files: [upload()] } });
    view.unmount();
    await act(async () => pending.resolve('data:image/jpeg;base64,STALE'));
    expect(getCard(existing.id)?.steps[0].photo).toBeUndefined();
  });
});