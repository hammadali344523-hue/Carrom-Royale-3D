import React from 'react';
import { AlertTriangle } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  adNote?: string | null;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  adNote,
  destructive = false,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#201B18] border border-[#F7F1E5]/15 p-6 shadow-2xl">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E5A93B]/15 text-[#E5A93B]">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 id="confirm-dialog-title" className="font-display text-xl font-bold text-[#F7F1E5]">
              {title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#F7F1E5]/80">{message}</p>
            {adNote && (
              <p className="mt-3 rounded-lg bg-[#2B241F] border border-[#F7F1E5]/10 px-3 py-2 text-xs text-[#E5A93B]">
                {adNote}
              </p>
            )}
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2E2722] text-sm font-semibold text-[#F7F1E5] hover:bg-[#3A312B] transition-colors cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
              destructive
                ? 'bg-[#D63A49] text-white hover:bg-[#B82D3B]'
                : 'bg-[#E5A93B] text-[#181411] hover:bg-[#F0B74A]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
