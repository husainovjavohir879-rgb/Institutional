"use client";

import { useState } from "react";
import { useMeasure } from "./useMeasure";
import { useTranslation } from "@/i18n";

/** Distribution of per-trade returns (% of equity). Green = wins, red = losses. */
export function WinLossHistogramSVG({ values, bins = 16, height = 190 }: { values: number[]; bins?: number; height?: number }) {
  const { t } = useTranslation();
  const [ref, w] = useMeasure<HTMLDivElement>(420);
  const [hover, setHover] = useState<number | null>(null);
  if (!values.length) return null;

  const lim = Math.max(0.01, ...values.map((v) => Math.abs(v)));
  const lo = -lim;
  const step = (2 * lim) / bins;
  const counts = Array.from({ length: bins }, () => 0);
  values.forEach((v) => {
    counts[Math.min(bins - 1, Math.floor((v - lo) / step))]++;
  });
  const maxC = Math.max(...counts, 1);
  const M = { l: 28, r: 8, t: 8, b: 22 };
  const iw = w - M.l - M.r;
  const ih = height - M.t - M.b;
  const bw = iw / bins;

  return (
    <div ref={ref} className="relative w-full" style={{ height }}>
      <svg width={w} height={height} role="img" aria-label={t("chart.distribution")} onPointerLeave={() => setHover(null)}>
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={M.l} x2={w - M.r} y1={M.t + ih * (1 - f)} y2={M.t + ih * (1 - f)} stroke="rgba(148,163,184,0.1)" />
            <text x={M.l - 5} y={M.t + ih * (1 - f) + 3} fontSize="9" textAnchor="end" fill="#64748b">
              {Math.round(maxC * f)}
            </text>
          </g>
        ))}
        {counts.map((c, i) => {
          const center = lo + step * (i + 0.5);
          const bh = (c / maxC) * ih;
          return (
            <rect
              key={i}
              x={M.l + i * bw + 1}
              y={M.t + ih - bh}
              width={Math.max(1, bw - 2)}
              height={bh}
              rx="2"
              fill={center >= 0 ? "#34d399" : "#fb7185"}
              opacity={hover === null || hover === i ? 0.9 : 0.4}
              onPointerEnter={() => setHover(i)}
            />
          );
        })}
        <line x1={M.l + iw / 2} x2={M.l + iw / 2} y1={M.t} y2={M.t + ih} stroke="rgba(226,232,240,0.4)" strokeDasharray="3 3" />
        <text x={M.l} y={height - 6} fontSize="10" fill="#64748b">{lo.toFixed(2)}%</text>
        <text x={M.l + iw / 2} y={height - 6} fontSize="10" textAnchor="middle" fill="#64748b">0%</text>
        <text x={w - M.r} y={height - 6} fontSize="10" textAnchor="end" fill="#64748b">+{lim.toFixed(2)}%</text>
      </svg>
      {hover !== null && (
        <div
          className="pointer-events-none absolute z-10 rounded-md border border-white/10 bg-slate-900/95 px-2.5 py-1.5 text-[11px] text-slate-200 shadow-xl"
          style={{ left: Math.min(Math.max(M.l + hover * bw - 30, 0), w - 140), top: 0 }}
        >
          <div className="font-semibold tabular-nums">
            {counts[hover]} {t("chart.trades")}
          </div>
          <div className="text-slate-400 tabular-nums">
            {(lo + step * hover).toFixed(2)}% → {(lo + step * (hover + 1)).toFixed(2)}%
          </div>
        </div>
      )}
    </div>
  );
}
