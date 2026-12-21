import React, { useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';

export default function ConfirmDialog({
  open,
  title = '확인',
  message = '',
  confirmLabel = '확인',
  cancelLabel = '취소',
  destructive = false,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onCancel?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
      role="alertdialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="fixed inset-0 bg-slate-900/30"
        onClick={onCancel}
        aria-hidden="true"
      />
      <div
        className="cg-modal-enter relative w-full max-w-sm bg-white border border-[var(--border-hairline)] rounded-xl p-5 space-y-4"
        style={{ boxShadow: 'var(--shadow-overlay)' }}
      >
        <div className="flex items-start gap-3">
          {destructive && (
            <div className="p-2 rounded-lg bg-red-50 text-red-600 shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
          )}
          <div className="space-y-1 min-w-0">
            <h2 className="text-sm font-bold text-slate-900">{title}</h2>
            {message && (
              <p className="text-xs text-slate-600 leading-relaxed">{message}</p>
            )}
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="cg-press px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-[var(--border-strong)] rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`cg-press px-3.5 py-1.5 text-xs font-semibold text-white rounded-lg cursor-pointer ${
              destructive
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-[var(--accent-solid)] hover:bg-[var(--accent-hover)]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
