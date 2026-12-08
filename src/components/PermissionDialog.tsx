import React, {useEffect, useRef} from 'react';

interface PermissionDialogProps {
  open: boolean;
  title: string;
  explanation: string;
  allowLabel: string;
  cancelLabel: string;
  onAllow: () => void;
  onCancel: () => void;
}

export const PermissionDialog: React.FC<PermissionDialogProps> = ({
  open,
  title,
  explanation,
  allowLabel,
  cancelLabel,
  onAllow,
  onCancel,
}) => {
  const allowRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (open) {
      allowRef.current?.focus();
    }
  }, [open]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="permission-dialog-title"
      aria-describedby="permission-dialog-desc"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-5"
    >
      <div className="w-full max-w-lg rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 space-y-5">
        <h2
          id="permission-dialog-title"
          className="text-2xl font-bold text-[var(--text-primary)]"
        >
          {title}
        </h2>
        <p
          id="permission-dialog-desc"
          className="text-base leading-relaxed text-[var(--text-secondary)]"
        >
          {explanation}
        </p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            ref={allowRef}
            type="button"
            onClick={onAllow}
            className="min-h-[64px] flex-1 rounded-xl bg-[var(--accent-bg)] px-6 py-4 text-lg font-bold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-bg-hover)]"
          >
            {allowLabel}
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[64px] flex-1 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--bg-canvas)] px-6 py-4 text-lg font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-hover)]"
          >
            {cancelLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
