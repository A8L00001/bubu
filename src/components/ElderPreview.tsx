import { useState } from 'react';
import { ChevronLeft, ChevronRight, Heart } from 'lucide-react';
import { FALLBACK_HINT } from '../lib/messages';
import { StepRail } from './StepRail';

interface PreviewStep {
  title: string;
  hint: string;
  detailHint?: string;
  photo?: string;
}

interface ElderPreviewProps {
  title: string;
  purpose: string;
  steps: PreviewStep[];
  prepItems?: string[];
  closing?: string;
}

export function ElderPreview({
  title,
  purpose,
  steps,
  prepItems = [],
  closing = '',
}: ElderPreviewProps) {
  const [current, setCurrent] = useState(0);
  const total = Math.max(steps.length, 1);
  const index = Math.min(current, total - 1);
  const step = steps[index];
  const stepTitle = step?.title.trim() || '第一步要做什么';
  const stepHint = step?.hint.trim() || FALLBACK_HINT;
  const stepDetail = step?.detailHint?.trim() ?? '';

  const goTo = (next: number) => {
    setCurrent(Math.min(Math.max(next, 0), total - 1));
  };

  return (
    <section
      aria-label="长辈端预览"
      className="rounded-2xl border border-line bg-paper p-3"
    >
      <div className="rounded-xl border border-line bg-surface p-4 shadow-lift">
        <div className="flex items-center justify-between gap-2 text-[12px] font-medium text-muted">
          <span className="tabular-nums">
            第 {index + 1} 步，共 {total} 步
          </span>
          <span>大字模式</span>
        </div>
        <div className="mt-2 flex items-center gap-1">
          <button
            type="button"
            onClick={() => goTo(index - 1)}
            disabled={index === 0}
            aria-label="查看上一步"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-ink/5 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40 disabled:pointer-events-none disabled:opacity-30"
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <StepRail
            compact
            total={total}
            current={index + 1}
            completed={[]}
            label={`预览第 ${index + 1} 步，共 ${total} 步`}
            className="flex-1"
          />
          <button
            type="button"
            onClick={() => goTo(index + 1)}
            disabled={index === total - 1}
            aria-label="查看下一步"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-ink/5 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40 disabled:pointer-events-none disabled:opacity-30"
          >
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
        <p aria-live="polite" className="sr-only">
          第 {index + 1} 步：{stepTitle}
        </p>

        <p className="mt-4 line-clamp-1 text-[13px] font-medium text-muted">
          {title.trim() || '未命名行动卡'}
        </p>
        {purpose.trim() ? (
          <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-muted">{purpose}</p>
        ) : null}

        <p className="mt-3 text-[21px] font-semibold leading-snug text-ink">{stepTitle}</p>
        <div className="mt-3 overflow-hidden rounded-lg border border-green-200 border-l-4 border-l-green bg-green-soft">
          <p className="border-b border-green-200 bg-green-soft px-3 py-1.5 text-[12px] font-medium text-green-deep">
            这一步要做什么
          </p>
          <p className="px-3 py-2.5 text-[16px] leading-[1.65] text-ink">{stepHint}</p>
        </div>

        {step?.photo ? (
          <img
            src={step.photo}
            alt="照片提示"
            className="mt-2.5 max-h-48 w-full rounded-lg border border-line bg-paper object-contain"
          />
        ) : null}

        {stepDetail ? (
          <div className="mt-2.5 rounded-lg border border-line bg-paper px-3.5 py-3">
            <p className="text-[12px] font-medium text-muted">具体提示 · 求助时展开</p>
            <p className="mt-1 text-[14px] leading-[1.65] text-ink/80">{stepDetail}</p>
          </div>
        ) : (
          <p className="mt-2.5 text-[12px] text-muted">还没填写具体提示</p>
        )}

        {prepItems.length > 0 ? (
          <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-muted">
            {prepItems.slice(0, 3).map((item) => (
              <li key={item}>{item}</li>
            ))}
            {prepItems.length > 3 ? <li>+{prepItems.length - 3}</li> : null}
          </ul>
        ) : null}

        {closing.trim() ? (
          <p className="mt-3 flex items-start gap-1.5 text-[12px] leading-relaxed text-muted">
            <Heart size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
            {closing}
          </p>
        ) : null}

        <div className="mt-4 space-y-2" aria-hidden="true">
          <div className="flex min-h-[52px] items-center justify-center rounded-xl border border-1.5 border-control-border bg-green px-4 text-[17px] font-semibold text-white shadow-button">
            做完了，下一步
          </div>
          <div className="flex min-h-[44px] items-center justify-center rounded-xl border border-1.5 border-amber-border bg-amber-soft px-4 text-[15px] font-semibold text-amber">
            卡住了？需要帮助
          </div>
        </div>
      </div>
      <p className="mt-3 text-center text-[12px] leading-relaxed text-muted">
        预览显示当前步骤效果，实际字号可在长辈端调节。
      </p>
    </section>
  );
}
