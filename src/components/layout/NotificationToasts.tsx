"use client";

import { AlertOctagon, AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { useAppState } from "@/context/AppStateContext";
import { cn } from "@/lib/utils";

const ICONS = {
  info: <Info size={16} className="text-sky-400" />,
  success: <CheckCircle2 size={16} className="text-emerald-400" />,
  warning: <AlertTriangle size={16} className="text-amber-400" />,
  danger: <AlertOctagon size={16} className="text-rose-400" />,
};

export function NotificationToasts() {
  const { toasts, dismissToast } = useAppState();
  return (
    <div className="pointer-events-none fixed bottom-20 right-3 z-[90] flex w-[min(92vw,360px)] flex-col gap-2 md:bottom-4 md:right-4" aria-live="polite">
      {toasts.map((n) => (
        <div
          key={n.id}
          className={cn(
            "toast-in pointer-events-auto flex items-start gap-3 rounded-xl border bg-slate-950/95 p-3 shadow-2xl backdrop-blur",
            n.level === "danger" ? "border-rose-500/50" : n.level === "warning" ? "border-amber-500/40" : n.level === "success" ? "border-emerald-500/40" : "border-sky-500/30",
          )}
        >
          <span className="mt-0.5">{ICONS[n.level]}</span>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-slate-100">{n.title}</div>
            <div className="mt-0.5 text-[11px] leading-snug text-slate-400">{n.body}</div>
          </div>
          <button onClick={() => dismissToast(n.id)} className="text-slate-500 hover:text-white" aria-label="dismiss">
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
