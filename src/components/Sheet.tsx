import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

let openSheets = 0;
let savedRootState: {
  inert: string | null;
  ariaHidden: string | null;
  overflow: string;
} | null = null;

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function Sheet({ open, onClose, title, description, children, footer }: SheetProps) {
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    if (openSheets === 0) {
      const root = document.getElementById('root');
      savedRootState = {
        inert: root?.getAttribute('inert') ?? null,
        ariaHidden: root?.getAttribute('aria-hidden') ?? null,
        overflow: document.body.style.overflow,
      };
      root?.setAttribute('inert', '');
      root?.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = 'hidden';
    }
    openSheets += 1;
    panelRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;

      const focusable = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null);

      if (focusable.length === 0) {
        event.preventDefault();
        panelRef.current.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      openSheets = Math.max(0, openSheets - 1);
      if (openSheets === 0 && savedRootState) {
        const root = document.getElementById('root');
        if (savedRootState.inert === null) root?.removeAttribute('inert');
        else root?.setAttribute('inert', savedRootState.inert);
        if (savedRootState.ariaHidden === null) root?.removeAttribute('aria-hidden');
        else root?.setAttribute('aria-hidden', savedRootState.ariaHidden);
        document.body.style.overflow = savedRootState.overflow;
        savedRootState = null;
      }
      previouslyFocused?.focus();
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-6">
      <div
        className="absolute inset-0 bg-ink/40"
        aria-hidden="true"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className="relative flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-paper shadow-soft outline-none sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-4 px-5 pb-2 pt-5">
          <div>
            <h2 id={titleId} className="text-[21px] font-semibold leading-snug text-ink">
              {title}
            </h2>
            {description ? (
              <p id={descriptionId} className="mt-1 text-[15px] leading-relaxed text-muted">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-ink/5 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40"
          >
            <X size={20} />
          </button>
        </div>

        <div className="min-h-0 overflow-y-auto overscroll-contain px-5 py-3">{children}</div>

        {footer ? (
          <div className="shrink-0 border-t border-line px-5 pb-safe pt-4">{footer}</div>
        ) : (
          <div className="shrink-0 pb-safe" />
        )}
      </div>
    </div>,
    document.body,
  );
}