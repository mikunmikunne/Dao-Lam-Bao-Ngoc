import React, { memo } from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import type { ToastItem } from '../types/petCare';

interface ToastContainerProps {
  toasts: ToastItem[];
}

export const ToastContainer: React.FC<ToastContainerProps> = memo(({ toasts }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      id="toast-container"
      aria-live="polite"
      className="fixed top-20 right-4 z-[60] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
    >
      {toasts.map((toast) => {
        const toneClass =
          toast.tone === 'urgent'
            ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
            : toast.tone === 'info'
              ? 'bg-[#F0FDFA] border-[#99F6E4] text-[#0F766E]'
              : 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]';
        const Icon =
          toast.tone === 'urgent'
            ? AlertTriangle
            : toast.tone === 'info'
              ? Info
              : CheckCircle2;

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-2.5 px-4 py-3 rounded-xl border shadow-lg text-sm font-medium ${toneClass}`}
          >
            <Icon className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{toast.message}</span>
          </div>
        );
      })}
    </div>
  );
});

ToastContainer.displayName = 'ToastContainer';
