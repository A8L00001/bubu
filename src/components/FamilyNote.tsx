import type { ReactNode } from 'react';
import { cx } from '../lib/cx';

export function FamilyNote({
  label,
  icon,
  aside,
  children,
  className,
  tone = 'paper',
}: {
  label: string;
  icon?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
  tone?: 'paper' | 'green';
}) {
  const green = tone === 'green';
  return (
    <section
      className={cx(
        'overflow-hidden rounded-card border shadow-sm',
        green ? 'border-green/25 bg-green-soft/70' : 'border-line bg-surface',
        className,
      )}
    >
      <div
        className={cx(
          'flex items-center gap-2 border-b px-5 py-3',
          green ? 'border-green/20 bg-green-soft' : 'border-line bg-note',
        )}
      >
        {icon ? <span className="shrink-0 text-green">{icon}</span> : null}
        <span className={cx('text-[14px] font-medium', green ? 'text-green-deep' : 'text-green')}>
          {label}
        </span>
        {aside ? (
          <span className="ml-auto shrink-0 text-[12px] tabular-nums text-muted">{aside}</span>
        ) : null}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}
