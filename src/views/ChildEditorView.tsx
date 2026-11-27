import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Eye,
  FileText,
  ImagePlus,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '../components/Button';
import { ElderPreview } from '../components/ElderPreview';
import { Field, FormSection, inputClass, inputErrorClass } from '../components/FormField';
import { Sheet } from '../components/Sheet';
import { useToast } from '../components/Toast';
import { createDemoCard } from '../data/demo';
import { clearCardDraft, draftKey, loadCardDraft, saveCardDraft } from '../lib/draft';
import { newId } from '../lib/id';
import {
  fileToPhoto,
  MAX_CARD_PHOTO_LENGTH,
  totalPhotoLength,
} from '../lib/photo';
import { getCard, saveCardWithStatus } from '../lib/storage';
import { validateCardForm, type CardValidationResult } from '../lib/validation';
import type { ActionCard, CardFormValues } from '../types';

interface ChildEditorViewProps {
  cardId?: string;
  navigate: (path: string) => void;
}

const EMPTY_ERRORS: CardValidationResult['errors'] = { stepTitles: {} };

function emptyForm(): CardFormValues {
  return {
    title: '',
    purpose: '',
    destination: '',
    dateText: '',
    estimatedMinutes: '',
    prepItems: [],
    steps: [{ id: newId('s'), title: '', hint: '', detailHint: '' }],
    contactName: '',
    contactRelation: '',
    contactPhone: '',
    closing: '',
  };
}

function toForm(card: ActionCard): CardFormValues {
  return {
    title: card.title,
    purpose: card.purpose,
    destination: card.destination,
    dateText: card.dateText,
    estimatedMinutes: card.estimatedMinutes ? String(card.estimatedMinutes) : '',
    prepItems: [...card.prepItems],
    steps: card.steps.map((step) => ({ ...step })),
    contactName: card.contact.name,
    contactRelation: card.contact.relation,
    contactPhone: card.contact.phone,
    closing: card.closing,
  };
}

function formSignature(form: CardFormValues): string {
  return JSON.stringify({
    ...form,
    steps: form.steps.map((step) => ({
      ...step,
      photo: step.photo ? `${step.photo.length}:${step.photo.slice(-48)}` : '',
    })),
  });
}

function buildCard(
  form: CardFormValues,
  existing: ActionCard | null,
): ActionCard {
  const now = Date.now();
  const steps = form.steps.map((step) => ({
    id: step.id,
    title: step.title.trim(),
    hint: step.hint.trim(),
    detailHint: step.detailHint.trim(),
    ...(step.photo ? { photo: step.photo } : {}),
  }));
  const sameStepOrder =
    existing !== null &&
    existing.steps.map((step) => step.id).join('|') === steps.map((step) => step.id).join('|');

  return {
    version: 1,
    id: existing?.id ?? newId(),
    title: form.title.trim(),
    purpose: form.purpose.trim(),
    destination: form.destination.trim(),
    dateText: form.dateText.trim(),
    estimatedMinutes: form.estimatedMinutes ? Number(form.estimatedMinutes) : null,
    prepItems: form.prepItems.map((item) => item.trim()).filter(Boolean),
    steps,
    contact: {
      name: form.contactName.trim(),
      relation: form.contactRelation.trim(),
      phone: form.contactPhone.trim(),
    },
    closing: form.closing.trim(),
    isDemo: existing?.isDemo,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    lastRun: sameStepOrder ? existing?.lastRun : undefined,
  };
}

export function ChildEditorView({ cardId, navigate }: ChildEditorViewProps) {
  const toast = useToast();
  const existing = useMemo(() => (cardId ? getCard(cardId) : null), [cardId]);
  const storageKey = useMemo(() => draftKey(cardId), [cardId]);
  const draft = useMemo(() => loadCardDraft(storageKey), [storageKey]);
  const baseline = useMemo(
    () => (existing ? toForm(existing) : emptyForm()),
    [existing],
  );
  const [form, setForm] = useState<CardFormValues>(() => draft ?? baseline);
  const [initialSnapshot] = useState(() => formSignature(baseline));
  const [draftRestored, setDraftRestored] = useState(Boolean(draft));
  const [openSteps, setOpenSteps] = useState<string[]>(() => {
    const first = (draft ?? baseline).steps[0];
    return first ? [first.id] : [];
  });
  const [errors, setErrors] = useState<CardValidationResult['errors']>(EMPTY_ERRORS);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [prepInput, setPrepInput] = useState('');
  const [photoBusy, setPhotoBusy] = useState<string[]>([]);
  const photoRequestsRef = useRef(new Map<string, symbol>());

  const isNew = !cardId;
  const dirty = useMemo(
    () => formSignature(form) !== initialSnapshot,
    [form, initialSnapshot],
  );
  const latestDraftRef = useRef({ storageKey, form, dirty });
  latestDraftRef.current = { storageKey, form, dirty };
  const skipDraftFlushRef = useRef(false);
  const isPristine =
    !form.title.trim() &&
    !form.purpose.trim() &&
    !form.destination.trim() &&
    !form.dateText.trim() &&
    !form.estimatedMinutes &&
    form.prepItems.length === 0 &&
    form.steps.length === 1 &&
    !form.steps[0].title.trim() &&
    !form.steps[0].hint.trim() &&
    !form.steps[0].detailHint.trim() &&
    !form.steps[0].photo &&
    !form.contactName.trim() &&
    !form.contactRelation.trim() &&
    !form.contactPhone.trim() &&
    !form.closing.trim();

  useEffect(() => {
    if (skipDraftFlushRef.current) return;
    if (!dirty) {
      clearCardDraft(storageKey);
      setDraftRestored(false);
      return;
    }
    const timer = window.setTimeout(() => saveCardDraft(storageKey, form), 400);
    return () => window.clearTimeout(timer);
  }, [dirty, form, storageKey]);

  useEffect(() => {
    if (!dirty) return;
    const flush = () => {
      if (!skipDraftFlushRef.current) saveCardDraft(storageKey, form);
    };
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, [dirty, form, storageKey]);

  useEffect(
    () => () => {
      photoRequestsRef.current.clear();
      const latest = latestDraftRef.current;
      if (!skipDraftFlushRef.current && latest.dirty) {
        saveCardDraft(latest.storageKey, latest.form);
      }
    },
    [],
  );

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const patch = (values: Partial<CardFormValues>) => setForm((prev) => ({ ...prev, ...values }));

  const toggleStep = (stepId: string) => {
    setOpenSteps((prev) =>
      prev.includes(stepId) ? prev.filter((id) => id !== stepId) : [...prev, stepId],
    );
  };

  const clearStepError = (stepId: string) => {
    setErrors((prev) => {
      if (!prev.stepTitles[stepId]) return prev;
      const stepTitles = { ...prev.stepTitles };
      delete stepTitles[stepId];
      return { ...prev, stepTitles };
    });
  };

  const updateStep = (
    stepId: string,
    values: Partial<CardFormValues['steps'][number]>,
  ) => {
    setForm((prev) => ({
      ...prev,
      steps: prev.steps.map((step) => (step.id === stepId ? { ...step, ...values } : step)),
    }));
    clearStepError(stepId);
  };

  const clearPhotoError = () => {
    setErrors((prev) => (prev.steps ? { ...prev, steps: undefined } : prev));
  };

  const cancelStepPhoto = (stepId: string) => {
    photoRequestsRef.current.delete(stepId);
    setPhotoBusy((prev) => prev.filter((id) => id !== stepId));
  };

  const cancelAllPhotos = () => {
    photoRequestsRef.current.clear();
    setPhotoBusy([]);
  };

  const setStepPhoto = async (stepId: string, file: File) => {
    const request = Symbol(stepId);
    photoRequestsRef.current.set(stepId, request);
    setPhotoBusy((prev) => prev.includes(stepId) ? prev : [...prev, stepId]);
    try {
      const photo = await fileToPhoto(file);
      if (photoRequestsRef.current.get(stepId) !== request) return;
      const current = latestDraftRef.current;
      if (!current.form.steps.some((step) => step.id === stepId)) return;
      const next = {
        ...current.form,
        steps: current.form.steps.map((step) => step.id === stepId ? { ...step, photo } : step),
      };
      if (totalPhotoLength(next.steps) > MAX_CARD_PHOTO_LENGTH) {
        toast('这张卡的照片总量太大了，请先删掉一些照片，或换一张更小的。');
        return;
      }
      // Publish synchronously so concurrent resolutions share the same photo budget.
      latestDraftRef.current = {
        ...current,
        form: next,
        dirty: formSignature(next) !== initialSnapshot,
      };
      setForm(next);
      clearPhotoError();
    } catch (error) {
      if (photoRequestsRef.current.get(stepId) === request) {
        toast(error instanceof Error ? error.message : '照片处理失败，请换一张试试');
      }
    } finally {
      if (photoRequestsRef.current.get(stepId) === request) cancelStepPhoto(stepId);
    }
  };

  const removeStepPhoto = (stepId: string) => {
    cancelStepPhoto(stepId);
    updateStep(stepId, { photo: undefined });
    clearPhotoError();
  };

  const addStep = () => {
    if (form.steps.length >= 10) {
      toast('最多添加 10 个步骤');
      return;
    }
    const step = { id: newId('s'), title: '', hint: '', detailHint: '' };
    patch({ steps: [...form.steps, step] });
    setOpenSteps((prev) => [...prev, step.id]);
  };

  const removeStep = (stepIndex: number) => {
    if (form.steps.length <= 1) {
      toast('至少保留一个步骤');
      return;
    }
    const step = form.steps[stepIndex];
    if (!step) return;
    cancelStepPhoto(step.id);
    const next = form.steps.filter((entry) => entry.id !== step.id);
    patch({ steps: next });
    toast(`已删除第 ${stepIndex + 1} 步`, {
      actionLabel: '撤销',
      onAction: () => {
        setForm((prev) => {
          if (prev.steps.some((entry) => entry.id === step.id)) return prev;
          const at = Math.min(stepIndex, prev.steps.length);
          return {
            ...prev,
            steps: [...prev.steps.slice(0, at), step, ...prev.steps.slice(at)],
          };
        });
        setOpenSteps((prev) => (prev.includes(step.id) ? prev : [...prev, step.id]));
      },
    });
  };

  const moveStep = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= form.steps.length) return;
    const next = [...form.steps];
    [next[index], next[target]] = [next[target], next[index]];
    patch({ steps: next });
  };

  const addPrepItem = () => {
    const item = prepInput.trim();
    if (!item) return;
    if (form.prepItems.length >= 8) {
      toast('最多添加 8 项准备物品');
      return;
    }
    if (form.prepItems.includes(item)) {
      toast('这一项已经在清单里了');
      return;
    }
    patch({ prepItems: [...form.prepItems, item] });
    setPrepInput('');
  };

  const removePrepItem = (item: string) => {
    const at = form.prepItems.indexOf(item);
    if (at < 0) return;
    patch({ prepItems: form.prepItems.filter((entry) => entry !== item) });
    toast(`已移除「${item}」`, {
      actionLabel: '撤销',
      onAction: () => {
        setForm((prev) => {
          if (prev.prepItems.includes(item)) return prev;
          const index = Math.min(at, prev.prepItems.length);
          return {
            ...prev,
            prepItems: [...prev.prepItems.slice(0, index), item, ...prev.prepItems.slice(index)],
          };
        });
      },
    });
  };

  const discardDraft = () => {
    cancelAllPhotos();
    clearCardDraft(storageKey);
    setForm(baseline);
    setErrors(EMPTY_ERRORS);
    setDraftRestored(false);
    setOpenSteps(baseline.steps[0] ? [baseline.steps[0].id] : []);
    toast('已从上次保存的内容重新开始');
  };

  const focusField = (id: string, stepId?: string) => {
    if (stepId) {
      setOpenSteps((prev) => (prev.includes(stepId) ? prev : [...prev, stepId]));
    }
    requestAnimationFrame(() => {
      const field = document.getElementById(id);
      if (!field) return;
      field.focus({ preventScroll: true });
      field.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    });
  };

  const validate = (): ActionCard | null => {
    if (photoRequestsRef.current.size > 0) {
      toast('照片还在处理中，请稍等处理完成后再保存。');
      return null;
    }
    const result = validateCardForm({
      title: form.title,
      steps: form.steps,
      contactPhone: form.contactPhone,
    });
    setErrors(result.errors);
    if (!result.valid) {
      toast('还有几处需要检查一下');
      if (result.errors.title) {
        focusField('card-title');
      } else if (result.errors.steps) {
        focusField('card-steps');
      } else if (Object.keys(result.errors.stepTitles).length > 0) {
        const first = form.steps.find((step) => result.errors.stepTitles[step.id]);
        if (first) focusField(`step-${first.id}-title`, first.id);
      } else if (result.errors.phone) {
        focusField('contact-phone');
      }
      return null;
    }
    if (totalPhotoLength(form.steps) > MAX_CARD_PHOTO_LENGTH) {
      setErrors({
        ...result.errors,
        steps: '照片总量超过本机保存上限。请删掉一些照片，或换一张更小的再保存。',
      });
      toast('照片太多，这张卡暂时保存不了');
      focusField('card-steps');
      return null;
    }
    return buildCard(form, existing);
  };

  const handleSave = (event: FormEvent) => {
    event.preventDefault();
    const card = validate();
    if (!card) return;
    const { persisted } = saveCardWithStatus(card);
    if (!persisted) {
      setStorageError('这张卡还没有写到本机。可能是浏览器没有允许保存，或存储空间不足；可以删掉一些照片，或检查隐私设置后再试。');
      toast('卡片未能保存到本机');
      return;
    }
    setStorageError(null);
    skipDraftFlushRef.current = true;
    clearCardDraft(storageKey);
    setDraftRestored(false);
    toast('已保存到本机');
    navigate('/cards');
  };

  const handlePreview = () => {
    const card = validate();
    if (!card) return;
    const { persisted } = saveCardWithStatus(card);
    if (!persisted) {
      setStorageError('暂时不能进入长辈模式。可能是浏览器没有允许保存，或存储空间不足；可以删掉一些照片，或检查隐私设置后再试。');
      toast('卡片未能保存到本机');
      return;
    }
    setStorageError(null);
    skipDraftFlushRef.current = true;
    clearCardDraft(storageKey);
    setDraftRestored(false);
    navigate(`/run/${card.id}`);
  };

  const handleLeave = () => {
    if (dirty) setConfirmLeave(true);
    else navigate('/cards');
  };

  const fillExample = () => {
    cancelAllPhotos();
    const demo = createDemoCard();
    const steps = demo.steps.map((step) => ({ ...step, id: newId('s') }));
    setForm({
      title: demo.title,
      purpose: demo.purpose,
      destination: demo.destination,
      dateText: demo.dateText,
      estimatedMinutes: demo.estimatedMinutes ? String(demo.estimatedMinutes) : '',
      prepItems: [...demo.prepItems],
      steps,
      contactName: '',
      contactRelation: '',
      contactPhone: '',
      closing: demo.closing,
    });
    setErrors(EMPTY_ERRORS);
    setOpenSteps(steps[0] ? [steps[0].id] : []);
    toast('已填入示例结构，请补充求助联系人');
  };

  if (cardId && !existing) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-2xl flex-col items-start justify-center px-5 py-10">
        <p className="text-[13px] font-medium text-green">找不到卡片</p>
        <h1 className="mt-2 text-[26px] font-semibold text-ink">这张行动卡可能已经被删除</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">
          回到行动卡列表看看其他卡片，或者重新创建一张。
        </p>
        <Button className="mt-6" onClick={() => navigate('/cards')} icon={<ArrowLeft size={18} />}>
          回到列表
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-5 pb-48 pt-5 sm:px-6 sm:pt-8">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleLeave}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg pr-3 text-[15px] font-medium text-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40"
        >
          <ArrowLeft size={18} aria-hidden="true" />
          返回
        </button>
        <div className="flex items-center gap-1">
          {isNew && isPristine ? (
            <button
              type="button"
              onClick={fillExample}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-[14px] font-medium text-green transition-colors hover:bg-green-soft/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40"
            >
              <FileText size={16} aria-hidden="true" />
              填入示例
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-[14px] font-medium text-muted transition-colors hover:bg-ink/5 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40 lg:hidden"
          >
            <Eye size={17} aria-hidden="true" />
            预览长辈端
          </button>
        </div>
      </div>

      <header className="mt-4 flex flex-wrap items-center gap-2">
        <h1 className="text-[30px] font-semibold tracking-tight text-ink sm:text-[34px]">
          {isNew ? '新建行动卡' : '编辑行动卡'}
        </h1>
        {existing?.isDemo ? (
          <span className="text-[12px] font-medium text-amber">
            示例
          </span>
        ) : null}
      </header>
      <p className="mt-1.5 text-[15px] leading-relaxed text-muted">
        保存后只留在本机，随时可以回来修改。带 * 的是必填项。
      </p>

      <div className="mt-5 flex gap-3 rounded-xl border border-green/20 bg-green-tint p-4">
        <ShieldCheck size={20} className="mt-0.5 shrink-0 text-green" aria-hidden="true" />
        <p className="text-[13.5px] leading-relaxed text-ink">
          这里只写事务步骤和现场提示，不写诊断、病情判断或用药建议。实际流程以医院现场指引为准。
        </p>
      </div>

      {draftRestored ? (
        <div
          role="status"
          className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber/25 bg-amber-soft/40 px-4 py-3"
        >
          <p className="text-[13.5px] leading-relaxed text-ink">
            已恢复上次没保存的编辑内容。
          </p>
          <button
            type="button"
            onClick={discardDraft}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-[13.5px] font-medium text-amber transition-colors hover:bg-amber/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber/40"
          >
            <RotateCcw size={15} aria-hidden="true" />
            从上次保存的内容重来
          </button>
        </div>
      ) : null}

      {storageError ? (
        <p
          role="alert"
          className="mt-3 rounded-xl border border-rose-line bg-rose-soft px-4 py-3 text-[13.5px] leading-relaxed text-rose"
        >
          {storageError}
        </p>
      ) : null}

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <form id="card-form" onSubmit={handleSave} className="space-y-4">
        <FormSection step={1} title="基本信息" hint="让长辈一打开就知道今天要做什么。">
          <Field
            id="card-title"
            label="卡片名称"
            required
            error={errors.title}
          >
            <input
              id="card-title"
              value={form.title}
              onChange={(event) => {
                patch({ title: event.target.value });
                setErrors((prev) => ({ ...prev, title: undefined }));
              }}
              maxLength={20}
              placeholder="去医院复诊"
              aria-invalid={errors.title ? true : undefined}
              aria-describedby={errors.title ? 'card-title-error' : undefined}
              className={inputClass + (errors.title ? ` ${inputErrorClass}` : '')}
            />
          </Field>

          <Field id="card-purpose" label="这次要做什么" hint="用一两句话说清楚目的，长辈开场会先看到。">
            <textarea
              id="card-purpose"
              value={form.purpose}
              onChange={(event) => patch({ purpose: event.target.value })}
              rows={3}
              maxLength={120}
              placeholder="例如：让医生看看上次的检查结果，按医院安排完成复查。"
              className={inputClass}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="card-destination" label="地点">
              <input
                id="card-destination"
                value={form.destination}
                onChange={(event) => patch({ destination: event.target.value })}
                maxLength={40}
                placeholder="例如：市第一医院 · 门诊楼"
                className={inputClass}
              />
            </Field>
            <Field id="card-date" label="时间说法">
              <input
                id="card-date"
                value={form.dateText}
                onChange={(event) => patch({ dateText: event.target.value })}
                maxLength={40}
                placeholder="例如：周三上午 9:30"
                className={inputClass}
              />
            </Field>
          </div>

          <Field id="card-duration" label="预计要做多久" hint="只是让长辈心里有个数，不用赶时间。">
            <select
              id="card-duration"
              value={form.estimatedMinutes}
              onChange={(event) => patch({ estimatedMinutes: event.target.value })}
              className={inputClass}
            >
              <option value="">不填写</option>
              <option value="15">大约 15 分钟</option>
              <option value="30">大约 30 分钟</option>
              <option value="45">大约 45 分钟</option>
              <option value="60">大约 1 小时</option>
              <option value="90">大约 1 个半小时</option>
              <option value="120">大约 2 小时</option>
            </select>
          </Field>
        </FormSection>

        <FormSection step={2} title="出发前带上" hint="最多 8 项，写常见、好找的东西。">
          {form.prepItems.length > 0 ? (
            <ul className="grid gap-1.5 sm:grid-cols-2">
              {form.prepItems.map((item) => (
                <li
                  key={item}
                  className="flex items-center justify-between gap-1 rounded-lg border border-1.5 border-control-border bg-paper/60 py-1.5 pl-3 pr-1.5 text-[14px] text-ink"
                >
                  {item}
                  <button
                    type="button"
                    onClick={() => removePrepItem(item)}
                    aria-label={`移除 ${item}`}
                    className="grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-ink/5 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="flex gap-2">
            <label htmlFor="prep-input" className="sr-only">
              添加准备物品
            </label>
            <input
              id="prep-input"
              value={prepInput}
              onChange={(event) => setPrepInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  addPrepItem();
                }
              }}
              maxLength={12}
              placeholder="例如：医保卡或就诊卡"
              className={inputClass}
            />
            <Button variant="secondary" className="shrink-0" onClick={addPrepItem} icon={<Plus size={17} />}>
              添加
            </Button>
          </div>
        </FormSection>

        <div id="card-steps" tabIndex={-1} className="scroll-mt-6 outline-none">
          <FormSection
            step={3}
            title="一步一步做"
            hint="每一步只写一个动作。“任务描述”是长辈先看到的，“具体提示”是点「给我点提示」后展开的。求助消息会自动带上卡片名和本步骤。"
          >
            {errors.steps ? (
              <p role="alert" className="text-sm font-medium text-rose">
                {errors.steps}
              </p>
            ) : null}

            <div className="space-y-3">
              {form.steps.map((step, index) => {
                const open = openSteps.includes(step.id);
                const photoInput = (
                  <input
                    id={`step-${step.id}-photo`}
                    type="file"
                    accept="image/*"
                    disabled={photoBusy.includes(step.id)}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = '';
                      if (file) void setStepPhoto(step.id, file);
                    }}
                    className="sr-only"
                  />
                );
                return (
                <div
                  key={step.id}
                  className="rounded-2xl border border-line bg-paper p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2 text-[13px]">
                      <span id={`step-${step.id}-label`} className="sr-only">
                        第 {index + 1} 步
                      </span>
                      <span
                        aria-hidden="true"
                        className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-green/25 bg-green-soft text-[12px] font-semibold tabular-nums text-green"
                      >
                        {index + 1}
                      </span>
                      {step.title.trim() ? (
                        <span className="truncate font-normal text-muted sm:hidden">
                          {step.title.trim()}
                        </span>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 items-center">
                      <button
                        type="button"
                        onClick={() => toggleStep(step.id)}
                        aria-expanded={open}
                        aria-controls={`step-${step.id}-body`}
                        aria-describedby={`step-${step.id}-label`}
                        className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-[12.5px] font-medium text-green transition-colors hover:bg-green-soft/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40 sm:hidden"
                      >
                        {open ? '收起' : '展开'}
                        {open ? (
                          <ChevronUp size={15} aria-hidden="true" />
                        ) : (
                          <ChevronDown size={15} aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => moveStep(index, -1)}
                        disabled={index === 0}
                        aria-label={`上移第 ${index + 1} 步`}
                        className="grid h-11 w-11 place-items-center rounded-lg text-muted transition-colors hover:bg-ink/5 disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40"
                      >
                        <ArrowUp size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveStep(index, 1)}
                        disabled={index === form.steps.length - 1}
                        aria-label={`下移第 ${index + 1} 步`}
                        className="grid h-11 w-11 place-items-center rounded-lg text-muted transition-colors hover:bg-ink/5 disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40"
                      >
                        <ArrowDown size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeStep(index)}
                        aria-label={`删除第 ${index + 1} 步`}
                        className="grid h-11 w-11 place-items-center rounded-lg text-muted transition-colors hover:bg-rose-soft hover:text-rose focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40"
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div
                    id={`step-${step.id}-body`}
                    className={`mt-3 space-y-3 ${open ? 'block' : 'hidden sm:block'}`}
                  >
                    <Field
                      id={`step-${step.id}-title`}
                      label="这一步做什么"
                      required
                      error={errors.stepTitles[step.id]}
                    >
                      <input
                        id={`step-${step.id}-title`}
                        value={step.title}
                        onChange={(event) => updateStep(step.id, { title: event.target.value })}
                        maxLength={30}
                        placeholder="例如：到导诊台报到"
                        aria-invalid={errors.stepTitles[step.id] ? true : undefined}
                        aria-describedby={
                          errors.stepTitles[step.id]
                            ? `step-${step.id}-title-error`
                            : undefined
                        }
                        className={
                          inputClass +
                          (errors.stepTitles[step.id] ? ` ${inputErrorClass}` : '')
                        }
                      />
                    </Field>

                    <Field
                      id={`step-${step.id}-hint`}
                      label="任务描述"
                      hint="长辈一打开这一步就先看到，写清楚要做什么。可以不填。"
                    >
                      <textarea
                        id={`step-${step.id}-hint`}
                        value={step.hint}
                        onChange={(event) => updateStep(step.id, { hint: event.target.value })}
                        rows={2}
                        maxLength={140}
                        placeholder="例如：找穿工作马甲的导诊员，说“我来复诊”。"
                        className={inputClass}
                      />
                    </Field>

                    <Field
                      id={`step-${step.id}-detail`}
                      label="具体提示"
                      hint="点「给我点提示」后展开，写得更具体一点。可以不填。"
                    >
                      <textarea
                        id={`step-${step.id}-detail`}
                        value={step.detailHint}
                        onChange={(event) => updateStep(step.id, { detailHint: event.target.value })}
                        rows={3}
                        maxLength={240}
                        placeholder="例如：把就诊卡和挂号信息拿在手上；听不清就请对方再说一遍。"
                        className={inputClass}
                      />
                    </Field>

                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-[15px] font-medium text-ink">照片提示</p>
                        <span className="text-[12px] text-muted">只保存在本机</span>
                      </div>
                      <p className="mb-2 mt-1.5 text-sm leading-relaxed text-muted">
                        可放指示牌、入口或要用的东西；不会进入分享链接。
                      </p>
                      {step.photo ? (
                        <div className="overflow-hidden rounded-xl border border-line bg-paper">
                          <img
                            src={step.photo}
                            alt={`第 ${index + 1} 步照片提示`}
                            className="max-h-60 w-full object-contain"
                          />
                          <div className="flex items-center justify-between gap-2 border-t border-line px-2 py-1.5">
                            <label
                              htmlFor={`step-${step.id}-photo`}
                              className="inline-flex min-h-11 cursor-pointer items-center rounded-lg px-2 text-[13px] font-medium text-green transition-colors hover:bg-green-soft/60 focus-within:ring-2 focus-within:ring-green/40"
                            >
                              {photoBusy.includes(step.id) ? '正在处理照片…' : '更换照片'}
                              {photoInput}
                            </label>
                            <button
                              type="button"
                              onClick={() => removeStepPhoto(step.id)}
                              className="inline-flex min-h-11 items-center rounded-lg px-2 text-[13px] font-medium text-muted transition-colors hover:bg-ink/5 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40"
                            >
                              移除照片
                            </button>
                          </div>
                        </div>
                      ) : (
                        <label
                          htmlFor={`step-${step.id}-photo`}
                          className="flex min-h-24 w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-1.5 border-dashed border-control-border bg-surface px-4 text-[13px] font-medium text-muted transition-colors hover:border-green/40 hover:text-ink focus-within:ring-2 focus-within:ring-green/40"
                        >
                          <ImagePlus size={18} aria-hidden="true" />
                          {photoBusy.includes(step.id) ? '正在处理照片…' : '添加照片'}
                          <span className="text-[12px] font-normal text-muted">
                            JPG 或 PNG · 会自动压缩
                          </span>
                          {photoInput}
                        </label>
                      )}
                    </div>
                  </div>
                </div>
                );
              })}
            </div>

            <Button
              variant="secondary"
              block
              onClick={addStep}
              disabled={form.steps.length >= 10}
              icon={<Plus size={18} />}
            >
              再添加一步
            </Button>
            <p className="text-[12.5px] text-muted">
              当前 {form.steps.length} / 10 步。描述留空时，长辈端会显示安全的通用提醒；求助消息会自动生成。
            </p>
          </FormSection>
        </div>

        <FormSection
          step={4}
          title="遇到困难找谁"
          hint="只有长辈主动点“联系家人”时才会用到。可以不填。"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="contact-name" label="怎么称呼">
              <input
                id="contact-name"
                value={form.contactName}
                onChange={(event) => patch({ contactName: event.target.value })}
                maxLength={12}
                placeholder="例如：小岚"
                className={inputClass}
              />
            </Field>
            <Field id="contact-relation" label="和长辈的关系">
              <input
                id="contact-relation"
                value={form.contactRelation}
                onChange={(event) => patch({ contactRelation: event.target.value })}
                maxLength={10}
                placeholder="例如：女儿"
                className={inputClass}
              />
            </Field>
          </div>
          <Field
            id="contact-phone"
            label="联系电话"
            error={errors.phone}
            hint="填写后，长辈端会显示“打电话”按钮。号码只保存在本机。"
          >
            <input
              id="contact-phone"
              value={form.contactPhone}
              onChange={(event) => {
                patch({ contactPhone: event.target.value });
                setErrors((prev) => ({ ...prev, phone: undefined }));
              }}
              inputMode="tel"
              autoComplete="tel"
              maxLength={20}
              placeholder="例如：138 0000 0000"
              aria-invalid={errors.phone ? true : undefined}
              aria-describedby={errors.phone ? 'contact-phone-error' : undefined}
              className={inputClass + (errors.phone ? ` ${inputErrorClass}` : '')}
            />
          </Field>
        </FormSection>

        <FormSection step={5} title="完成时想说的话" hint="完成页会出现这句话，可以是一句温暖的话。">
          <Field id="card-closing" label="给长辈的一句话">
            <textarea
              id="card-closing"
              value={form.closing}
              onChange={(event) => patch({ closing: event.target.value })}
              rows={3}
              maxLength={120}
              placeholder="例如：不着急，一步一步来。今天这件事，你自己就能办成。"
              className={inputClass}
            />
          </Field>
        </FormSection>
        </form>

        <aside className="hidden lg:block">
          <div className="sticky top-6 max-h-[calc(100dvh-7rem)] space-y-3 overflow-y-auto overscroll-contain pr-1">
            <div className="flex items-center gap-2">
              <Eye size={17} className="text-muted" aria-hidden="true" />
              <h2 className="text-[15px] font-medium text-ink">长辈端实时预览</h2>
            </div>
            <ElderPreview
              title={form.title}
              purpose={form.purpose}
              steps={form.steps}
              prepItems={form.prepItems}
              closing={form.closing}
            />
            <p className="text-[12px] leading-relaxed text-muted">
              不会自动保存；点底部「保存并预览」进入完整长辈流程。
            </p>
          </div>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-2.5 px-5 pb-safe pt-3 sm:px-6">
          <Button
            variant="secondary"
            onClick={handlePreview}
            disabled={photoBusy.length > 0}
            icon={<Eye size={18} aria-hidden="true" />}
          >
            保存并预览
          </Button>
          <Button
            type="submit"
            form="card-form"
            disabled={photoBusy.length > 0}
            icon={<Save size={18} aria-hidden="true" />}
          >
            保存卡片
          </Button>
        </div>
      </div>

      <Sheet
        open={confirmLeave}
        onClose={() => setConfirmLeave(false)}
        title="离开编辑页？"
        description="还有修改没有保存，离开后这些内容会丢失。"
        footer={
          <div className="flex gap-2.5">
            <Button variant="secondary" block onClick={() => setConfirmLeave(false)}>
              继续编辑
            </Button>
            <Button
              variant="danger"
              block
              onClick={() => {
                skipDraftFlushRef.current = true;
                clearCardDraft(storageKey);
                setDraftRestored(false);
                setConfirmLeave(false);
                navigate('/cards');
              }}
            >
              不保存离开
            </Button>
          </div>
        }
      >
        <p className="text-[14px] leading-relaxed text-muted">
          也可以先选「继续编辑」，再点底部的保存按钮。
        </p>
      </Sheet>

      <Sheet
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title="长辈端预览"
        description="按当前编辑内容生成，可用左右箭头查看每一步；不会自动保存。"
        footer={
          <Button block onClick={() => setPreviewOpen(false)}>
            继续编辑
          </Button>
        }
      >
        <ElderPreview
          title={form.title}
          purpose={form.purpose}
          steps={form.steps}
          prepItems={form.prepItems}
          closing={form.closing}
        />
      </Sheet>
    </div>
  );
}