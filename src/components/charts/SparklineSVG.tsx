import { useId } from "react";

export function SparklineSVG({
  data,
  width = 120,
  height = 36,
  color,
}: {
  data: number[];
  width?: number;
  height?: number;
  color?: string;
}) {
  const gid = useId().replace(/:/g, "");
  if (data.length < 2) return <svg width={width} height={height} aria-hidden />;
  const lo = Math.min(...data);
  const hi = Math.max(...data);
  const rng = hi - lo || 1;
  const c = color ?? (data[data.length - 1] >= data[0] ? "#34d399" : "#fb7185");
  const pts = data.map((v, i) => [(i / (data.length - 1)) * (width - 2) + 1, height - 3 - ((v - lo) / rng) * (height - 6)]);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join("");
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="overflow-visible">
      <defs>
        <linearGradient id={`s${gid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c} stopOpacity="0.28" />
          <stop offset="1" stopColor={c} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d}L${width - 1},${height}L1,${height}Z`} fill={`url(#s${gid})`} />
      <path d={d} fill="none" stroke={c} strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="2.2" fill={c} />
    </svg>
  );
}

/** Downsample long series for sparklines */
export function downsample(values: number[], target = 40): number[] {
  if (values.length <= target) return values;
  const out: number[] = [];
  for (let i = 0; i < target; i++) out.push(values[Math.round((i / (target - 1)) * (values.length - 1))]);
  return out;
}
