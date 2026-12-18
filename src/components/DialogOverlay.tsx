import React from 'react';

export interface DialogState {
  type: 'info' | 'confirm' | 'warning';
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm?: () => void;
  onCancel?: () => void;
}

interface DialogOverlayProps {
  dialog: DialogState | null;
  onClose: () => void;
}

export const DialogOverlay: React.FC<DialogOverlayProps> = ({ dialog, onClose }) => {
  if (!dialog) return null;

  const isConfirm = dialog.type === 'confirm' || dialog.type === 'warning';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        <div
          className={`flex items-center justify-between border-b px-5 py-3.5 ${
            dialog.type === 'warning'
              ? 'border-amber-200 bg-amber-50 text-amber-950'
              : 'border-slate-200 bg-slate-50 text-slate-900'
          }`}
        >
          <span className="text-sm font-semibold">
            {dialog.title ??
              (dialog.type === 'warning'
                ? 'Confirmation Required'
                : dialog.type === 'confirm'
                ? 'Confirm Action'
                : 'OptiCorp Notice')}
          </span>
        </div>
        <div className="px-5 py-4">
          <p className="whitespace-pre-line text-sm leading-relaxed text-slate-600">
            {dialog.message}
          </p>
        </div>
        <div className="flex justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-5 py-3">
          {isConfirm ? (
            <>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  dialog.onCancel?.();
                }}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
              >
                {dialog.cancelLabel ?? 'No'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  dialog.onConfirm?.();
                }}
                className={`rounded-lg px-4 py-2 text-xs font-semibold text-white transition-colors ${
                  dialog.type === 'warning'
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-sky-700 hover:bg-sky-800'
                }`}
              >
                {dialog.confirmLabel ?? 'Yes'}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                onClose();
                dialog.onConfirm?.();
              }}
              className="rounded-lg bg-sky-700 px-5 py-2 text-xs font-semibold text-white hover:bg-sky-800 transition-colors"
            >
              OK
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
