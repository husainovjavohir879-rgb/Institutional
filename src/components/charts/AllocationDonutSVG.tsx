"use client";

import { useState, type ReactNode } from "react";
import { fmtPct } from "@/lib/utils";

export interface DonutSlice {
  id: string;
  label: string;
  value: number;
  color: string;
}

export function AllocationDonutSVG({
  slices,
  size = 190,
  centerTitle,
  centerValue,
  renderValue,
}: {
  slices: DonutSlice[];
  size?: number;
  centerTitle?: ReactNode;
  centerValue?: ReactNode;
  renderValue?: (v: number) => string;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const total = slices.reduce((a, s) => a + Math.max(0, s.value), 0);
  const r = size / 2 - 16;
  const c = 2 * Math.PI * r;
  let offset = 0;
  const active = slices.find((s) => s.id === hover);

  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="allocation">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(148,163,184,0.1)" strokeWidth="18" />
          {total > 0 &&
            slices.map((s) => {
              const len = (Math.max(0, s.value) / total) * c;
              const el = (
                <circle
                  key={s.id}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={hover === s.id ? 22 : 18}
                  strokeDasharray={`${Math.max(0, len - 1.5)} ${c - Math.max(0, len - 1.5)}`}
                  strokeDashoffset={-offset}
                  transform={`rotate(-90 ${size / 2} ${size / 2})`}
                  opacity={hover && hover !== s.id ? 0.35 : 1}
                  style={{ transition: "all .15s" }}
                  onPointerEnter={() => setHover(s.id)}
                  onPointerLeave={() => setHover(null)}
                />
              );
              offset += len;
              return el;
            })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          <span className="line-clamp-1 text-[10px] uppercase tracking-wider text-slate-500">{active ? active.label : centerTitle}</span>
          <span className="text-base font-semibold tabular-nums text-slate-100">
            {active ? (renderValue ? renderValue(active.value) : fmtPct((active.value / total) * 100, 1)) : centerValue}
          </span>
          {active && <span className="text-[10px] text-slate-500">{fmtPct((active.value / total) * 100, 1)}</span>}
        </div>
      </div>
      <ul className="min-w-[150px] flex-1 space-y-1.5">
        {slices.map((s) => (
          <li
            key={s.id}
            onPointerEnter={() => setHover(s.id)}
            onPointerLeave={() => setHover(null)}
            className="flex items-center justify-between gap-3 text-xs"
          >
            <span className="flex min-w-0 items-center gap-2 text-slate-300">
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: s.color }} />
              <span className="truncate">{s.label}</span>
            </span>
            <span className="tabular-nums text-slate-400">{total > 0 ? fmtPct((s.value / total) * 100, 1) : "—"}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
