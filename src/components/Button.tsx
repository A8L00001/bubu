import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from '../lib/cx';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'amber' | 'danger';
export type ButtonSize = 'md' | 'lg' | 'xl';

const BASE =
  'inline-flex select-none items-center justify-center gap-2 rounded-control font-semibold transition-[color,background-color,border-color,box-shadow,transform] duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40 focus-visible:ring-offset-2 focus-visible:ring-offset-paper active:scale-[0.98] active:duration-100 disabled:cursor-not-allowed disabled:opacity-50';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'border border-1.5 border-control-border bg-green text-white shadow-button hover:bg-green-deep',
  secondary:
    'border border-1.5 border-control-border bg-surface text-ink shadow-lift hover:bg-paper',
  ghost: 'text-ink/80 hover:bg-ink/5 active:bg-ink/10',
  amber:
    'border border-1.5 border-amber-border bg-amber-soft text-amber hover:bg-amber-hover',
  danger:
    'border border-1.5 border-control-border bg-surface text-rose hover:bg-rose-soft',
};

const SIZES: Record<ButtonSize, string> = {
  md: 'min-h-11 px-4 text-[15px]',
  lg: 'min-h-12 px-5 text-[16px]',
  xl: 'min-h-[68px] px-6 text-[21px]',
};

export function buttonClasses(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'lg',
  block = false,
): string {
  return cx(BASE, VARIANTS[variant], SIZES[size], block && 'w-full');
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  icon?: ReactNode;
  iconRight?: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'lg',
  block = false,
  icon,
  iconRight,
  className,
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button type={type} className={cx(buttonClasses(variant, size, block), className)} {...props}>
      {icon ? <span className="shrink-0">{icon}</span> : null}
      <span>{children}</span>
      {iconRight ? <span className="shrink-0">{iconRight}</span> : null}
    </button>
  );
}