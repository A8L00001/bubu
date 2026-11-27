import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

const ToastContext = createContext<
  (message: string, options?: { actionLabel?: string; onAction?: () => void }) => void
>(() => undefined);

export function useToast(): (
  message: string,
  options?: { actionLabel?: string; onAction?: () => void },
) => void {
  return useContext(ToastContext);
}

interface ToastState {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timerRef = useRef<number | null>(null);

  const dismiss = useCallback(() => {
    setToast(null);
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const show = useCallback(
    (
      message: string,
      options?: { actionLabel?: string; onAction?: () => void },
    ) => {
      setToast({
        message,
        actionLabel: options?.actionLabel,
        onAction: options?.onAction,
      });
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(
        () => setToast(null),
        options?.actionLabel ? 6000 : 2800,
      );
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-3 z-[80] flex justify-center px-4"
      >
        {toast ? (
          <div className="rise flex max-w-full items-center gap-3 rounded-xl border border-white/10 bg-ink py-2.5 pl-4 pr-2 text-[15px] font-medium text-paper">
            <span>{toast.message}</span>
            {toast.actionLabel && toast.onAction ? (
              <button
                type="button"
                onClick={() => {
                  const action = toast.onAction;
                  dismiss();
                  action?.();
                }}
                className="pointer-events-auto inline-flex min-h-10 shrink-0 items-center rounded-lg px-3 text-[14px] font-semibold text-white underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                {toast.actionLabel}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </ToastContext.Provider>
  );
}