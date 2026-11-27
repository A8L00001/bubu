import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Clock,
  Footprints,
  Heart,
  ListChecks,
  MapPin,
  RotateCcw,
} from 'lucide-react';
import { Button } from '../components/Button';
import { MissingCard } from '../components/MissingCard';
import { Sheet } from '../components/Sheet';
import { StepDot, StepRail } from '../components/StepRail';
import { TextSizeButton } from '../components/TextSizeButton';
import { formatEstimate, remainingStepCount } from '../lib/format';
import { getCard, updateLastRun } from '../lib/storage';
import type { ActionCard } from '../types';

export function RunIntroView({
  cardId,
  navigate,
}: {
  cardId: string;
  navigate: (path: string) => void;
}) {
  const [card] = useState<ActionCard | null>(() => getCard(cardId));
  const [showSteps, setShowSteps] = useState(false);
  const [confirmRestart, setConfirmRestart] = useState(false);

  if (!card) return <MissingCard navigate={navigate} />;

  const resumeIndex =
    card.lastRun &&
    card.lastRun.stepIndex >= 0 &&
    card.lastRun.stepIndex < card.steps.length
      ? card.lastRun.stepIndex
      : null;

  const startAt = (index: number, resetDifficulties = false) => {
    updateLastRun(
      card.id,
      index,
      resetDifficulties ? [] : card.lastRun?.difficultStepIndexes,
    );
    navigate(`/run/${card.id}/step/${index}`);
  };

  const estimate = formatEstimate(card.estimatedMinutes);

  return (
    <div className="elder-theme min-h-dvh pb-40">
      <header className="mx-auto flex w-full max-w-xl items-center justify-between px-5 pt-safe sm:px-6 sm:pt-8">
        <button
          type="button"
          onClick={() => navigate('/elder')}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg pr-3 text-[17px] font-medium text-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40"
        >
          <ArrowLeft size={20} aria-hidden="true" />
          返回
        </button>
        <TextSizeButton />
      </header>

      <main className="mx-auto w-full max-w-xl px-5 pt-6 sm:px-6">
        <div className="flex flex-wrap items-baseline gap-2">
          <h1 className="elder-title text-ink">{card.title}</h1>
          {card.isDemo ? (
            <span className="text-[12px] font-medium text-amber">虚构示例</span>
          ) : null}
        </div>

        <p className="elder-body mt-3 text-muted">
          {card.purpose || '按下面的步骤，一步一步来完成。'}
        </p>

        {card.destination || card.dateText || estimate ? (
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[16px] text-muted">
            {card.destination ? (
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={17} aria-hidden="true" />
                {card.destination}
              </span>
            ) : null}
            {card.dateText ? (
              <span className="inline-flex items-center gap-1.5">
                <Clock size={17} aria-hidden="true" />
                {card.dateText}
              </span>
            ) : null}
            {estimate ? (
              <span className="inline-flex items-center gap-1.5">
                <ListChecks size={17} aria-hidden="true" />
                {estimate}
              </span>
            ) : null}
          </div>
        ) : null}

        {!card.destination && !card.contact.phone ? (
          <p className="mt-5 flex items-start gap-2.5 rounded-xl border border-line bg-note/60 px-4 py-3 text-[16px] leading-relaxed text-muted">
            <Heart size={17} className="mt-1 shrink-0 text-green" aria-hidden="true" />
            还没有填写联系人，卡住时可以让家人补充。
          </p>
        ) : null}

        {resumeIndex !== null ? (
          <div className="mt-5 flex items-start gap-3 rounded-xl border border-green/25 bg-green-tint p-4">
            <StepDot state="current" index={resumeIndex + 1} className="mt-0.5" />
            <div className="min-w-0">
              <p className="text-[17px] font-semibold text-ink">
                上次停在第 {resumeIndex + 1} 步，还剩{' '}
                {remainingStepCount(card.steps.length, resumeIndex)} 步
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                <p className="text-[15px] text-muted">进度已经保存在这台手机上。</p>
                <button
                  type="button"
                  onClick={() => setConfirmRestart(true)}
                  className="inline-flex min-h-9 items-center gap-1 text-[15px] font-medium text-green underline underline-offset-4 transition-colors hover:text-green-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40"
                >
                  <RotateCcw size={15} aria-hidden="true" />
                  从第一步重新开始
                </button>
              </div>
            </div>
          </div>
        ) : null}

        <section className="mt-6 overflow-hidden rounded-card border border-line bg-surface shadow-card">
          {card.prepItems.length > 0 ? (
            <div className="border-b border-line p-5 sm:p-6">
              <h2 className="flex items-center gap-2 text-[18px] font-semibold text-ink">
                <Check size={18} className="text-muted" aria-hidden="true" />
                出门前带上
              </h2>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {card.prepItems.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-[18px] leading-relaxed text-ink">
                    <span
                      aria-hidden="true"
                      className="mt-[0.7em] h-1.5 w-1.5 shrink-0 rounded-full border border-green/50 bg-paper"
                    />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="p-5 sm:p-6">
            <button
              type="button"
              onClick={() => setShowSteps((value) => !value)}
              aria-expanded={showSteps}
              className="flex w-full items-center justify-between gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40"
            >
              <span className="text-[18px] font-semibold text-ink">
                一共 {card.steps.length} 步
              </span>
              <span className="inline-flex items-center gap-1 text-[15px] font-medium text-green">
                {showSteps ? '收起' : '先看看'}
                <ChevronDown
                  size={18}
                  className={'transition-transform ' + (showSteps ? 'rotate-180' : '')}
                  aria-hidden="true"
                />
              </span>
            </button>

            {showSteps ? (
              <ol className="mt-4 border-t border-line pt-4">
                {card.steps.map((step, index) => (
                  <li key={step.id} className="relative flex gap-3 pb-4 last:pb-0">
                    {index < card.steps.length - 1 ? (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-0 left-3.5 top-8 border-l border-dashed border-line"
                      />
                    ) : null}
                    <StepDot state="todo" index={index + 1} />
                    <span className="pt-0.5 text-[19px] leading-relaxed text-ink">{step.title}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <div aria-hidden="true" className="mt-3.5">
                <StepRail
                  compact
                  total={card.steps.length}
                  current={resumeIndex !== null ? resumeIndex + 1 : 0}
                  label={`${card.title} 的路线`}
                />
              </div>
            )}
          </div>

          {card.closing ? (
            <div className="flex items-start gap-2 border-t border-line bg-note/70 px-5 py-4 text-[16px] leading-relaxed text-muted sm:px-6">
              <Heart size={17} className="mt-1 shrink-0 text-green" aria-hidden="true" />
              {card.closing}
            </div>
          ) : null}
        </section>

        {card.isDemo ? (
          <p className="mt-4 text-[13px] leading-relaxed text-muted">
            这是虚构的演示卡片，不代表真实医院流程。实际情况以现场指引为准。
          </p>
        ) : null}
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper">
        <div className="mx-auto w-full max-w-xl px-5 pb-safe pt-3 sm:px-6">
          <Button
            size="xl"
            block
            onClick={() => startAt(resumeIndex ?? 0)}
            icon={resumeIndex !== null ? <ArrowRight size={22} /> : <Footprints size={22} />}
          >
            {resumeIndex !== null ? `继续做第 ${resumeIndex + 1} 步` : '我准备好了，开始'}
          </Button>
        </div>
      </div>

      <Sheet
        open={confirmRestart}
        onClose={() => setConfirmRestart(false)}
        title="从第一步重新开始？"
        description="当前进度会被覆盖，行动卡本身不会改变。"
        footer={
          <div className="flex flex-col gap-2.5">
            <Button
              block
              onClick={() => {
                setConfirmRestart(false);
                startAt(0, true);
              }}
            >
              从第一步开始
            </Button>
            <Button variant="secondary" block onClick={() => setConfirmRestart(false)}>
              继续上次的进度
            </Button>
          </div>
        }
      >
        <p className="text-[15px] leading-relaxed text-muted">
          如果是第一次做，或者想从头再走一遍，可以从第一步开始。
        </p>
      </Sheet>
    </div>
  );
}