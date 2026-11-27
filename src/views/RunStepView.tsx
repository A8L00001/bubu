import { useEffect, useState } from 'react';
import { ArrowLeft, Check, CheckCircle2, LifeBuoy, ListChecks, ShieldCheck, Volume2, VolumeX } from 'lucide-react';
import { Button } from '../components/Button';
import { FamilyNote } from '../components/FamilyNote';
import { MissingCard } from '../components/MissingCard';
import { Sheet } from '../components/Sheet';
import { StepRail } from '../components/StepRail';
import { TextSizeButton } from '../components/TextSizeButton';
import { fallbackHint } from '../lib/messages';
import { canSpeak, stopSpeaking, toggleSpeech } from '../lib/speech';
import { completeCardRun, getCard, listCompletions, updateLastRun } from '../lib/storage';
import type { ActionCard } from '../types';
import type { NavigateFn } from '../hooks/useHashRoute';
import { HelpSheet } from './run/HelpSheet';

interface RunStepViewProps {
  cardId: string;
  index: number;
  navigate: NavigateFn;
}

function completedRunRedirect(cardId: string): string | null {
  const current = getCard(cardId);
  if (!current || current.lastRun) return null;
  const latest = listCompletions(cardId)[0];
  if (!latest) return null;
  return `/run/${current.id}/done?record=${encodeURIComponent(latest.id)}`;
}

export function RunStepView({ cardId, index, navigate }: RunStepViewProps) {
  const [card] = useState<ActionCard | null>(() => getCard(cardId));
  const [helpOpen, setHelpOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [persistenceWarning, setPersistenceWarning] = useState(false);
  const [difficulties, setDifficulties] = useState<number[]>(
    () => card?.lastRun?.difficultStepIndexes ?? [],
  );
  const [speaking, setSpeaking] = useState(false);
  const speechSupported = canSpeak();

  useEffect(() => {
    stopSpeaking();
    setSpeaking(false);
    return () => stopSpeaking();
  }, [index]);

  useEffect(() => {
    if (!card || index < 0 || index >= card.steps.length) return;
    const completedPath = completedRunRedirect(card.id);
    if (completedPath) {
      navigate(completedPath, { replace: true });
      return;
    }
    const persisted = updateLastRun(card.id, index, difficulties);
    if (!persisted) setPersistenceWarning(true);
  }, [card, index, difficulties, navigate]);

  useEffect(() => {
    setHelpOpen(false);
    setPhotoOpen(false);
  }, [index]);

  useEffect(() => {
    if (card && index >= card.steps.length) {
      navigate(`/run/${card.id}`);
    }
  }, [card, index, navigate]);

  if (!card) return <MissingCard navigate={navigate} />;
  if (index >= card.steps.length) return null;

  const step = card.steps[index];
  const total = card.steps.length;
  const isLast = index === total - 1;

  const openHelp = () => {
    setDifficulties((prev) =>
      prev.includes(index) ? prev : [...prev, index].sort((a, b) => a - b),
    );
    setHelpOpen(true);
  };

  const handleNext = () => {
    if (finishing) return;
    if (isLast) {
      const completedPath = completedRunRedirect(card.id);
      if (completedPath) {
        navigate(completedPath, { replace: true });
        return;
      }
      setFinishing(true);
      const completion = completeCardRun(card.id, difficulties);
      if (completion) {
        const donePath = completion.persisted
          ? `/run/${card.id}/done?record=${encodeURIComponent(completion.id)}`
          : `/run/${card.id}/done`;
        navigate(donePath);
      } else {
        setFinishing(false);
        navigate(`/run/${card.id}`);
      }
      return;
    }
    updateLastRun(card.id, index + 1);
    navigate(`/run/${card.id}/step/${index + 1}`);
  };

  return (
    <div className="elder-theme min-h-dvh pb-64">
      <header className="sticky top-0 z-20 border-b border-line bg-paper">
        <div className="mx-auto flex w-full max-w-xl items-center justify-between gap-3 px-5 pt-safe sm:px-6">
          <button
            type="button"
            onClick={() => setConfirmExit(true)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg pr-3 text-[16px] font-medium text-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40"
          >
            <ArrowLeft size={19} aria-hidden="true" />
            先退出
          </button>
          <div className="flex items-center gap-3">
            <span className="text-[14px] font-medium tabular-nums text-muted">
              第 {index + 1} 步，共 {total} 步
            </span>
            <TextSizeButton className="shrink-0 px-2.5 text-[13px]" />
          </div>
        </div>
        <div className="mx-auto w-full max-w-xl px-5 pb-3.5 pt-2.5 sm:px-6">
          <StepRail
            total={total}
            current={index + 1}
            compact={total > 7}
            label={`第 ${index + 1} 步，共 ${total} 步`}
          />
        </div>
      </header>

      <main key={index} className="rise mx-auto w-full max-w-xl px-5 pt-6 sm:px-6 sm:pt-8">
        {persistenceWarning ? (
          <p
            role="alert"
            className="mb-5 rounded-2xl border border-amber-line bg-amber-soft px-4 py-3 text-[14px] leading-relaxed text-amber"
          >
            这台手机没有允许长期保存进度。当前页面还能继续，但刷新或关闭后可能恢复不了。
          </p>
        ) : null}

        <div aria-live="polite" className="sr-only">
          第 {index + 1} 步，共 {total} 步：{step.title}
        </div>

        <h1 className="elder-title text-balance text-ink">{step.title}</h1>

        {speechSupported ? (
          <button
            type="button"
            onClick={() =>
              toggleSpeech(`第 ${index + 1} 步。${step.title}。${fallbackHint(step)}`, setSpeaking)
            }
            aria-pressed={speaking}
            className="mt-4 inline-flex min-h-14 items-center gap-2 rounded-full border border-1.5 border-control-border bg-green-soft/60 px-5 text-[18px] font-medium text-green-deep transition-colors hover:bg-green-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40"
          >
            {speaking ? (
              <VolumeX size={20} aria-hidden="true" />
            ) : (
              <Volume2 size={20} aria-hidden="true" />
            )}
            {speaking ? '停止朗读' : '读给我听'}
          </button>
        ) : null}

        <FamilyNote
          className="mt-6"
          tone="green"
          label="这一步要做什么"
          icon={<ListChecks size={18} aria-hidden="true" />}
          aside={`第 ${index + 1} 步`}
        >
          <p className="elder-copy text-ink">{fallbackHint(step)}</p>
        </FamilyNote>

        {step.photo ? (
          <div className="mt-5">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-[14px] font-medium text-muted">照片提示</p>
              <span className="text-[13px] text-muted">点一下可以放大</span>
            </div>
            <button
              type="button"
              onClick={() => setPhotoOpen(true)}
              aria-label="放大照片提示"
              className="mt-2 block w-full overflow-hidden rounded-2xl border border-1.5 border-control-border bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40"
            >
              <img
                src={step.photo}
                alt={`第 ${index + 1} 步照片提示`}
                className="max-h-[40vh] w-full object-contain"
              />
            </button>
          </div>
        ) : null}

        <p className="mt-5 flex items-start gap-1.5 text-[16px] leading-relaxed text-muted">
          <ShieldCheck size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
          不着急，按自己的节奏来。做完这一步，再点下面的按钮。卡住了就点「需要帮助」。
        </p>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper">
        <div className="mx-auto w-full max-w-xl px-5 pb-safe pt-3 sm:px-6">
          <div className="space-y-2">
            <Button
              variant="amber"
              block
              className="min-h-[56px] text-[18px]"
              onClick={openHelp}
              icon={<LifeBuoy size={20} aria-hidden="true" />}
            >
              卡住了？需要帮助
            </Button>
            <Button
              size="xl"
              block
              className="min-h-[72px]"
              onClick={handleNext}
              disabled={finishing}
              icon={isLast ? <CheckCircle2 size={22} /> : <Check size={22} />}
            >
              {isLast ? '全部完成了' : '做完了，下一步'}
            </Button>
            {index > 0 ? (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => navigate(`/run/${card.id}/step/${index - 1}`)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-4 text-[16px] font-medium text-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40"
                >
                  <ArrowLeft size={17} aria-hidden="true" />
                  上一步
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <HelpSheet
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        card={card}
        step={step}
        stepIndex={index}
      />

      {step.photo ? (
        <Sheet
          open={photoOpen}
          onClose={() => setPhotoOpen(false)}
          title="照片提示"
          description={step.title}
          footer={
            <Button size="lg" block onClick={() => setPhotoOpen(false)}>
              看清楚了
            </Button>
          }
        >
          <img
            src={step.photo}
            alt={`第 ${index + 1} 步照片提示`}
            className="w-full rounded-xl border border-line bg-paper object-contain"
          />
        </Sheet>
      ) : null}

      <Sheet
        open={confirmExit}
        onClose={() => setConfirmExit(false)}
        title="先退出吗？"
        description="进度已经保存在这台手机上，下次可以接着做。"
        footer={
          <div className="flex flex-col gap-2.5">
            <Button size="lg" block onClick={() => setConfirmExit(false)}>
              继续做这一步
            </Button>
            <Button
              variant="secondary"
              block
              onClick={() => {
                setConfirmExit(false);
                navigate('/elder');
              }}
            >
              退出到选卡
            </Button>
          </div>
        }
      >
        <p className="text-[15px] leading-relaxed text-muted">
          如果今天不方便，可以改天再来。卡片本身不会改变。
        </p>
      </Sheet>
    </div>
  );
}