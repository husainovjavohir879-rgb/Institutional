import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type BadgeTone = "neutral" | "good" | "warn" | "bad" | "info" | "violet" | "gold";

const TONES: Record<BadgeTone, string> = {
  neutral: "bg-slate-500/15 text-slate-300 border-slate-500/25",
  good: "bg-emerald-500/12 text-emerald-300 border-emerald-500/30",
  warn: "bg-amber-500/12 text-amber-300 border-amber-500/30",
  bad: "bg-rose-500/14 text-rose-300 border-rose-500/35",
  info: "bg-sky-500/12 text-sky-300 border-sky-500/30",
  violet: "bg-violet-500/12 text-violet-300 border-violet-500/30",
  gold: "bg-yellow-500/12 text-yellow-300 border-yellow-500/30",
};

export function Badge({
  tone = "neutral",
  children,
  icon,
  className,
  title,
}: {
  tone?: BadgeTone;
  children: ReactNode;
  icon?: ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[10.5px] font-medium leading-4",
        TONES[tone],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}
