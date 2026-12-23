import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface Props extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  padded?: boolean;
  glow?: "none" | "emerald" | "rose" | "amber" | "sky";
}

const GLOW: Record<NonNullable<Props["glow"]>, string> = {
  none: "",
  emerald: "shadow-[0_0_0_1px_rgba(16,185,129,0.25),0_0_30px_-12px_rgba(16,185,129,0.35)]",
  rose: "shadow-[0_0_0_1px_rgba(244,63,94,0.35),0_0_30px_-10px_rgba(244,63,94,0.45)]",
  amber: "shadow-[0_0_0_1px_rgba(245,158,11,0.3),0_0_30px_-12px_rgba(245,158,11,0.35)]",
  sky: "shadow-[0_0_0_1px_rgba(56,189,248,0.25),0_0_30px_-12px_rgba(56,189,248,0.35)]",
};

export function GlassCard({ children, className, padded = true, glow = "none", ...rest }: Props) {
  return (
    <div
      className={cn(
        "rounded-xl border border-white/[0.07] bg-slate-900/60 backdrop-blur-md",
        padded && "p-4",
        GLOW[glow],
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}

export function SectionTitle({ children, right, className }: { children: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <div className={cn("mb-3 flex items-center justify-between gap-3", className)}>
      <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">{children}</h3>
      {right}
    </div>
  );
}
