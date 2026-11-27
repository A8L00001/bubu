import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BatteryMedium,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  LifeBuoy,
  Phone,
  Signal,
  Wifi,
} from 'lucide-react';
import { createDemoCard } from '../data/demo';
import { copyText } from '../lib/share';
import { cx } from '../lib/cx';

const DEMO_CARD = createDemoCard(0);
const DEMO_STEPS = DEMO_CARD.steps;
const HELP_STEP = DEMO_STEPS[2];
const CONTACT = DEMO_CARD.contact;
const START_INDEX = 1;
const CYCLE_MS = 5000;
const RESUME_MS = 8000;

const HELP_MESSAGE = `我在做「${DEMO_CARD.title}」，卡在「${HELP_STEP.title}」这一步。${HELP_STEP.hint}你能帮帮我吗？（虚构示例）`;

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40';

export function PhoneDemo() {
  const reducedMotion = usePrefersReducedMotion();
  const [index, setIndex] = useState(START_INDEX);
  const [helpLevel, setHelpLevel] = useState(0);
  const [paused, setPaused] = useState(false);
  const [dialNote, setDialNote] = useState(false);
  const [copyStatus, setCopyStatus] = useState<string | null>(null);
  const resumeTimer = useRef<number | null>(null);
  const total = DEMO_STEPS.length;
  const step = DEMO_STEPS[index];
  const isFirst = index === 0;
  const isLast = index === total - 1;

  useEffect(() => {
    if (reducedMotion || helpLevel > 0 || paused) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % total);
    }, CYCLE_MS);
    return () => window.clearInterval(timer);
  }, [reducedMotion, helpLevel, paused, index, total]);

  useEffect(
    () => () => {
      if (resumeTimer.current !== null) window.clearTimeout(resumeTimer.current);
    },
    [],
  );

  const openHelp = () => {
    if (resumeTimer.current !== null) window.clearTimeout(resumeTimer.current);
    setHelpLevel(1);
    setPaused(true);
    setDialNote(false);
    setCopyStatus(null);
  };

  const closeHelp = () => {
    setHelpLevel(0);
    if (resumeTimer.current !== null) window.clearTimeout(resumeTimer.current);
    resumeTimer.current = window.setTimeout(() => setPaused(false), RESUME_MS);
  };

  const goTo = (next: number) => {
    if (helpLevel > 0) closeHelp();
    setIndex(Math.min(Math.max(next, 0), total - 1));
  };

  const handleCopyHelp = async () => {
    const copied = await copyText(HELP_MESSAGE);
    setCopyStatus(copied ? '已复制求助消息（虚构示例）。' : '复制失败，请长按文字手动复制。');
  };

  const label =
    helpLevel > 0
      ? `长辈模式的界面示例：帮助第 ${helpLevel} 级，共 3 级，「${HELP_STEP.title}」的虚构求助文案`
      : `长辈模式的界面示例：第 ${index + 1} 步，共 ${total} 步，「${step.title}」，底部是「做完了，下一步」大按钮和「需要帮助」入口`;

  return (
    <div className="relative mx-auto w-full max-w-[340px]">
      <span className="absolute -right-2 -top-3 z-10 rounded-full border border-amber-line bg-amber-soft px-2.5 py-1 text-[13px] font-medium text-amber shadow-sm">
        虚构示例
      </span>
      <div
        id="phone-demo-preview"
        role="group"
        aria-label={label}
        className="rounded-[36px] border border-line-strong bg-surface p-2.5 shadow-lg"
      >
        <div className="overflow-hidden rounded-[28px] bg-paper">
          <div className="flex h-[520px] flex-col px-4 pb-4 pt-3">
            <div
              aria-hidden="true"
              className="flex h-5 items-center justify-between text-[12px] font-medium tabular-nums text-muted"
            >
              <span>9:41</span>
              <span className="flex items-center gap-1">
                <Signal size={13} />
                <Wifi size={13} />
                <BatteryMedium size={15} />
              </span>
            </div>

            {helpLevel === 0 ? (
              <>
                <div className="mt-3 flex items-center justify-between text-[12px] font-medium tabular-nums text-muted">
                  <span>
                    第 {index + 1} 步 / 共 {total} 步
                  </span>
                  <span className="rounded-full bg-green-soft px-2 py-0.5 text-[11px] text-green-deep">
                    长辈模式
                  </span>
                </div>
                <div className="mt-2.5 flex items-center gap-1" aria-hidden="true">
                  {DEMO_STEPS.map((item, itemIndex) => (
                    <span
                      key={item.id}
                      className={cx(
                        'flex-1 rounded-full transition-colors duration-300',
                        itemIndex === index ? 'h-3 bg-green' : 'h-1.5',
                        itemIndex < index && 'bg-green',
                        itemIndex > index && 'bg-progress-todo',
                      )}
                    />
                  ))}
                </div>

                <div className="min-h-4 flex-1" />

                <div key={index} className={cx(!reducedMotion && 'demo-step')}>
                  <p className="text-[28px] font-semibold leading-[1.25] tracking-tight text-ink">
                    {step.title}
                  </p>
                  <p className="mt-3 rounded-2xl border border-green-200 border-l-4 border-l-green bg-green-soft px-3.5 py-3 text-[18px] leading-[1.6] text-ink">
                    {step.hint}
                  </p>
                </div>

                <div className="mt-5 space-y-2">
                  <button
                    type="button"
                    onClick={openHelp}
                    className={cx(
                      'flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl border border-1.5 border-amber-border bg-amber-soft text-[18px] font-semibold text-amber transition-colors hover:bg-amber-hover',
                      FOCUS_RING,
                    )}
                  >
                    <LifeBuoy size={19} aria-hidden="true" />
                    需要帮助
                  </button>
                  <button
                    type="button"
                    onClick={() => goTo(isLast ? 0 : index + 1)}
                    className={cx(
                      'flex min-h-[64px] w-full items-center justify-center gap-2 rounded-2xl border border-1.5 border-control-border text-[18px] font-semibold text-white shadow-button transition-colors',
                      isLast ? 'bg-green-deep hover:bg-green' : 'bg-green hover:bg-green-deep',
                      FOCUS_RING,
                    )}
                  >
                    <Check size={19} aria-hidden="true" />
                    {isLast ? '全部完成了' : '做完了，下一步'}
                  </button>
                </div>
              </>
            ) : (
              <div key={helpLevel} className={cx('flex flex-1 flex-col', !reducedMotion && 'rise')}>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <div
                    className="flex gap-1"
                    role="group"
                    aria-label={`帮助级别，当前第 ${helpLevel} 级，共 3 级`}
                  >
                    {[1, 2, 3].map((level) => (
                      <span
                        key={level}
                        className={cx(
                          'rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums',
                          level === helpLevel
                            ? 'border border-amber-line bg-amber-soft text-amber'
                            : 'text-muted/70',
                        )}
                      >
                        L{level}
                      </span>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={closeHelp}
                    className={cx(
                      'inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-[13px] font-medium text-muted transition-colors hover:text-ink',
                      FOCUS_RING,
                    )}
                  >
                    <ArrowLeft size={14} aria-hidden="true" />
                    返回步骤
                  </button>
                </div>

                <div className="mt-4 flex-1">
                  <p className="text-[13px] font-medium text-amber">
                    {helpLevel === 1 ? 'L1 · 轻提示' : helpLevel === 2 ? 'L2 · 详细说明' : 'L3 · 联系家人'}
                  </p>
                  <div
                    className={cx(
                      'mt-2 flex min-h-[140px] items-center rounded-2xl border px-3.5 py-3',
                      helpLevel === 3
                        ? 'border-peach bg-peach/60'
                        : 'border-green-200 border-l-4 border-l-green bg-green-soft',
                    )}
                  >
                    {helpLevel === 1 ? (
                      <p className="text-[18px] leading-[1.6] text-ink">{HELP_STEP.hint}</p>
                    ) : null}
                    {helpLevel === 2 ? (
                      <p className="text-[18px] leading-[1.6] text-ink">{HELP_STEP.detailHint}</p>
                    ) : null}
                    {helpLevel === 3 ? (
                      <div className="flex items-center gap-3">
                        <span
                          aria-hidden="true"
                          className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-peach text-[20px] font-semibold text-ink shadow-sm"
                        >
                          {CONTACT.name.slice(0, 1)}
                        </span>
                        <div className="min-w-0">
                          <p className="text-[17px] font-semibold text-ink">{CONTACT.name}</p>
                          <p className="text-[13px] text-muted">{CONTACT.relation} · 虚构示例</p>
                        </div>
                      </div>
                    ) : null}
                  </div>
                  {helpLevel === 1 ? (
                    <p className="mt-2 text-[13px] leading-relaxed text-muted">
                      先按这句话试一次，不行再看下一级。
                    </p>
                  ) : null}
                  {helpLevel === 3 && dialNote ? (
                    <p role="status" className="mt-2 text-[13px] leading-relaxed text-amber">
                      这是虚构示例，不会发起真实拨号。
                    </p>
                  ) : null}
                  {helpLevel === 3 && copyStatus ? (
                    <p role="status" className="mt-2 text-[13px] leading-relaxed text-green">
                      {copyStatus}
                    </p>
                  ) : null}
                </div>

                <div className="mt-4 space-y-2">
                  {helpLevel < 3 ? (
                    <>
                      <button
                        type="button"
                        onClick={closeHelp}
                        className={cx(
                          'flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl border border-1.5 border-control-border bg-green text-[18px] font-semibold text-white shadow-button transition-colors hover:bg-green-deep',
                          FOCUS_RING,
                        )}
                      >
                        <Check size={18} aria-hidden="true" />
                        我再试试
                      </button>
                      <button
                        type="button"
                        onClick={() => setHelpLevel(helpLevel + 1)}
                        className={cx(
                          'flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-1.5 border-control-border bg-surface text-[16px] font-medium text-ink transition-colors hover:bg-paper',
                          FOCUS_RING,
                        )}
                      >
                        {helpLevel === 1 ? '还是不清楚' : '联系家人'}
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setDialNote(true)}
                        className={cx(
                          'flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl border border-1.5 border-control-border bg-green text-[18px] font-semibold text-white shadow-button transition-colors hover:bg-green-deep',
                          FOCUS_RING,
                        )}
                      >
                        <Phone size={18} aria-hidden="true" />
                        打电话
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyHelp}
                        className={cx(
                          'flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-1.5 border-control-border bg-surface text-[16px] font-medium text-ink transition-colors hover:bg-paper',
                          FOCUS_RING,
                        )}
                      >
                        <Copy size={16} aria-hidden="true" />
                        复制求助消息
                      </button>
                    </>
                  )}
                  <p className="pt-1 text-center text-[11px] text-muted">
                    虚构示例 · 不会自动发送
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div
        role="group"
        aria-label="示例步骤翻页"
        className="mt-3 flex items-center justify-between gap-2"
      >
        <button
          type="button"
          onClick={() => goTo(index - 1)}
          disabled={isFirst}
          aria-label="查看上一步示例"
          aria-controls="phone-demo-preview"
          className={cx(
            'inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2.5 text-[14px] font-medium text-muted transition-colors hover:bg-ink/5 hover:text-ink disabled:pointer-events-none disabled:opacity-30',
            FOCUS_RING,
          )}
        >
          <ChevronLeft size={16} aria-hidden="true" />
          上一步
        </button>
        <div className="flex flex-1 items-center justify-center gap-1.5" aria-hidden="true">
          {DEMO_STEPS.map((item, itemIndex) => (
            <span
              key={item.id}
              className={cx(
                'h-2 w-2 rounded-full transition-colors duration-300',
                itemIndex === index ? 'bg-green' : 'bg-line',
              )}
            />
          ))}
        </div>
        <p aria-live="polite" className="sr-only">
          第 {index + 1} / {total} 步
        </p>
        <button
          type="button"
          onClick={() => goTo(index + 1)}
          disabled={isLast}
          aria-label="查看下一步示例"
          aria-controls="phone-demo-preview"
          className={cx(
            'inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2.5 text-[14px] font-medium text-muted transition-colors hover:bg-ink/5 hover:text-ink disabled:pointer-events-none disabled:opacity-30',
            FOCUS_RING,
          )}
        >
          下一步
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}