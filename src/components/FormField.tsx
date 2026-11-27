import type { ReactNode } from 'react';
import { cx } from '../lib/cx';

export const inputClass =
  'w-full rounded-xl border border-1.5 border-control-border bg-paper px-4 py-3 text-[17px] leading-relaxed text-ink placeholder:text-muted/70 transition-[background-color,border-color,box-shadow] focus:border-green focus:bg-surface focus:outline-none focus:ring-2 focus:ring-green/20';

export const inputErrorClass =
  'border-rose/50 focus:border-rose focus:ring-rose/15';

interface FieldProps {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: ReactNode;
}

export function Field({ id, label, required, hint, error, children }: FieldProps) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[15px] font-medium text-ink">
        {label}
        {required ? (
          <span className="ml-1 text-rose" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      {hint ? <p className="mb-2 text-sm leading-relaxed text-muted">{hint}</p> : null}
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm font-medium text-rose">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function FormSection({
  step,
  title,
  hint,
  children,
}: {
  step?: number;
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-card border border-line bg-surface p-5 sm:p-6">
      <div className="mb-5 flex items-start gap-3 border-b border-line pb-4">
        {step ? (
          <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full border border-green/25 bg-green-soft text-[13px] font-semibold tabular-nums text-green">
            {String(step).padStart(2, '0')}
          </span>
        ) : null}
        <div>
          <h2 className="text-[18px] font-semibold text-ink">{title}</h2>
          {hint ? <p className={cx('mt-1 text-sm leading-relaxed text-muted')}>{hint}</p> : null}
        </div>
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}