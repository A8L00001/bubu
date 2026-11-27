import { Check } from 'lucide-react';
import { cx } from '../lib/cx';

export type StepState = 'done' | 'current' | 'todo';

export function StepDot({
  state,
  index,
  className,
}: {
  state: StepState;
  index: number;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        'grid h-7 w-7 shrink-0 place-items-center rounded-full border text-[12px] font-medium tabular-nums transition-colors',
        state === 'done' && 'border-green bg-green text-white',
        state === 'current' && 'border-green bg-surface text-green ring-4 ring-green/10',
        state === 'todo' && 'border-line bg-surface text-muted',
        className,
      )}
    >
      {state === 'done' ? <Check size={13} strokeWidth={2.5} /> : index}
    </span>
  );
}

export function StepRail({
  total,
  current,
  completed,
  label,
  compact = false,
  className,
}: {
  total: number;
  current: number;
  completed?: number[];
  label?: string;
  compact?: boolean;
  className?: string;
}) {
  if (total <= 0) return null;

  const now = Math.min(Math.max(current, 0), total);
  const isDone = (index: number) =>
    completed ? completed.includes(index) : index < now;

  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={now}
      aria-label={label ?? `第 ${now} 步，共 ${total} 步`}
      className={cx('flex items-center', className)}
    >
      {Array.from({ length: total }, (_, i) => {
        const index = i + 1;
        const done = isDone(index);
        const active = !done && index === now;
        return (
          <div key={index} className="flex min-w-0 flex-1 items-center last:flex-none">
            <span
              aria-hidden="true"
              className={cx(
                'grid shrink-0 place-items-center rounded-full border font-medium tabular-nums transition-colors',
                compact ? 'h-5 w-5 text-[10px]' : 'h-7 w-7 text-[12px]',
                done && 'border-green bg-green text-white',
                active &&
                  (compact
                    ? 'border-green bg-green-soft text-green'
                    : 'border-green bg-surface text-green ring-4 ring-green/10'),
                !done && !active && 'border-line bg-surface text-muted',
              )}
            >
              {done ? (
                <Check size={compact ? 10 : 13} strokeWidth={2.5} />
              ) : (
                index
              )}
            </span>
            {index < total ? (
              <span
                aria-hidden="true"
                className={cx(
                  'mx-1.5 min-w-[6px] flex-1 border-t border-dashed',
                  done ? 'border-green/40' : 'border-line',
                )}
              />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}