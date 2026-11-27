import { HandHeart } from 'lucide-react';
import { cx } from '../lib/cx';

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className={cx(
          'grid place-items-center rounded-lg bg-green text-white',
          compact ? 'h-9 w-9' : 'h-10 w-10',
        )}
      >
        <HandHeart size={compact ? 18 : 22} aria-hidden="true" />
      </span>
      <span
        className={cx(
          'font-semibold tracking-tight text-ink',
          compact ? 'text-[17px]' : 'text-[19px]',
        )}
      >
        这次我自己来
      </span>
    </span>
  );
}