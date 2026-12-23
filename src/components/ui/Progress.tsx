import { cn, clamp } from "@/lib/utils";

const TONES = {
  good: "bg-emerald-500",
  warn: "bg-amber-500",
  bad: "bg-rose-500",
  info: "bg-sky-500",
  neutral: "bg-slate-400",
};

export function Progress({
  value,
  tone = "good",
  height = 6,
  markers = [],
  className,
}: {
  value: number;
  tone?: keyof typeof TONES;
  height?: number;
  /** Vertical markers 0-100 (e.g. circuit breaker threshold) */
  markers?: number[];
  className?: string;
}) {
  return (
    <div className={cn("relative w-full overflow-hidden rounded-full bg-white/[0.07]", className)} style={{ height }}>
      <div className={cn("h-full rounded-full transition-all duration-500", TONES[tone])} style={{ width: `${clamp(value, 0, 100)}%` }} />
      {markers.map((m, i) => (
        <span key={i} className="absolute top-0 h-full w-0.5 bg-white/70" style={{ left: `${clamp(m, 0, 100)}%` }} />
      ))}
    </div>
  );
}
