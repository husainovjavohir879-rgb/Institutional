"use client";

import { useId, useState, type ReactNode } from "react";
import { useMeasure } from "./useMeasure";
import { fmtDate } from "@/lib/utils";

export interface TSPoint {
  t: number;
  v: number;
}

interface Props {
  data: TSPoint[];
  height?: number;
  color: string;
  formatY: (n: number) => string;
  renderTip: (p: TSPoint, index: number) => ReactNode;
  baseline?: number;
  yDomain?: [number, number];
  ariaLabel: string;
  /** Step the line (equity changes only on trade close) */
  step?: boolean;
}

const M = { l: 58, r: 12, t: 10, b: 24 };

export function TimeSeriesChart({ data, height = 260, color, formatY, renderTip, baseline, yDomain, ariaLabel, step = false }: Props) {
  const [ref, width] = useMeasure<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const gid = useId().replace(/:/g, "");

  const w = width;
  const iw = w - M.l - M.r;
  const ih = height - M.t - M.b;
  const t0 = data[0]?.t ?? 0;
  const t1 = data[data.length - 1]?.t ?? 1;
  let lo = yDomain?.[0] ?? Math.min(...data.map((d) => d.v), baseline ?? Infinity);
  let hi = yDomain?.[1] ?? Math.max(...data.map((d) => d.v), baseline ?? -Infinity);
  if (!yDomain) {
    const pad = (hi - lo) * 0.08 || 1;
    lo -= pad;
    hi += pad;
  }
  const x = (t: number) => M.l + ((t - t0) / Math.max(1, t1 - t0)) * iw;
  const y = (v: number) => M.t + (1 - (v - lo) / Math.max(1e-9, hi - lo)) * ih;

  let line = "";
  data.forEach((p, i) => {
    if (i === 0) line += `M${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`;
    else if (step) line += `L${x(p.t).toFixed(1)},${y(data[i - 1].v).toFixed(1)}L${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`;
    else line += `L${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`;
  });
  const fillBase = baseline !== undefined && yDomain ? y(baseline) : M.t + ih;
  const area = data.length ? `${line}L${x(t1).toFixed(1)},${fillBase.toFixed(1)}L${x(t0).toFixed(1)},${fillBase.toFixed(1)}Z` : "";

  const yTicks = Array.from({ length: 5 }, (_, i) => lo + ((hi - lo) * i) / 4);
  const xTicks = Array.from({ length: 5 }, (_, i) => t0 + ((t1 - t0) * i) / 4);

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const tt = t0 + ((px - M.l) / iw) * (t1 - t0);
    let best = 0;
    let bd = Infinity;
    for (let i = 0; i < data.length; i++) {
      const d = Math.abs(data[i].t - tt);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    setHover(best);
  };

  const hp = hover !== null ? data[hover] : null;
  const hx = hp ? x(hp.t) : 0;
  const hy = hp ? y(hp.v) : 0;

  return (
    <div ref={ref} className="relative w-full select-none" style={{ height }}>
      <svg
        width={w}
        height={height}
        role="img"
        aria-label={ariaLabel}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
        className="touch-pan-y"
      >
        <defs>
          <linearGradient id={`g${gid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.32" />
            <stop offset="100%" stopColor={color} stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {yTicks.map((v, i) => (
          <g key={i}>
            <line x1={M.l} x2={w - M.r} y1={y(v)} y2={y(v)} stroke="rgba(148,163,184,0.1)" />
            <text x={M.l - 8} y={y(v) + 3} textAnchor="end" fontSize="10" fill="#64748b">
              {formatY(v)}
            </text>
          </g>
        ))}
        {xTicks.map((t, i) => (
          <text key={i} x={x(t)} y={height - 7} textAnchor={i === 0 ? "start" : i === 4 ? "end" : "middle"} fontSize="10" fill="#64748b">
            {fmtDate(t)}
          </text>
        ))}
        {baseline !== undefined && baseline > lo && baseline < hi && (
          <line x1={M.l} x2={w - M.r} y1={y(baseline)} y2={y(baseline)} stroke="rgba(148,163,184,0.45)" strokeDasharray="4 4" />
        )}
        <path d={area} fill={`url(#g${gid})`} />
        <path d={line} fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
        {hp && (
          <g>
            <line x1={hx} x2={hx} y1={M.t} y2={M.t + ih} stroke="rgba(226,232,240,0.35)" />
            <circle cx={hx} cy={hy} r="4" fill={color} stroke="#020617" strokeWidth="2" />
          </g>
        )}
      </svg>
      {hp && hover !== null && (
        <div
          className="pointer-events-none absolute z-10 rounded-md border border-white/10 bg-slate-900/95 px-2.5 py-1.5 text-[11px] text-slate-200 shadow-xl"
          style={{ left: Math.min(Math.max(hx + 12, 4), w - 170), top: Math.max(hy - 52, 0), minWidth: 130 }}
        >
          {renderTip(hp, hover)}
        </div>
      )}
    </div>
  );
}
