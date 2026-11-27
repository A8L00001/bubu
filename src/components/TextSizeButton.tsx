import { Type } from 'lucide-react';
import {
  cycleElderTextSize,
  TEXT_SIZE_LABELS,
  useElderTextSize,
} from '../lib/textSize';

export function TextSizeButton({ className = '' }: { className?: string }) {
  const size = useElderTextSize();
  const label = TEXT_SIZE_LABELS[size];

  return (
    <button
      type="button"
      onClick={cycleElderTextSize}
      aria-label={`字号：${label}。点击切换`}
      title="切换字号"
      className={
        'inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-[13px] font-medium text-muted transition-colors hover:border-green/30 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40 ' +
        className
      }
    >
      <Type size={16} aria-hidden="true" />
      <span aria-live="polite">字号 {label}</span>
    </button>
  );
}