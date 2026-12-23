"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface TabItem<T extends string> {
  id: T;
  label: ReactNode;
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  className,
}: {
  items: TabItem<T>[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div role="tablist" className={cn("inline-flex rounded-lg border border-white/[0.07] bg-slate-950/60 p-0.5", className)}>
      {items.map((it) => (
        <button
          key={it.id}
          role="tab"
          aria-selected={value === it.id}
          onClick={() => onChange(it.id)}
          className={cn(
            "rounded-md px-3 py-1.5 text-xs font-medium transition",
            value === it.id ? "bg-emerald-500/15 text-emerald-300" : "text-slate-400 hover:text-slate-200",
          )}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}
