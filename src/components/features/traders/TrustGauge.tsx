import { trustTone } from "@/services/analytics.service";

const COLORS = { good: "#34d399", mid: "#fbbf24", bad: "#fb7185" };

export function TrustGauge({ score, size = 54 }: { score: number; size?: number }) {
  const r = size / 2 - 4;
  const c = 2 * Math.PI * r;
  const color = COLORS[trustTone(score)];
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`Trust ${score}`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(148,163,184,0.15)" strokeWidth="4" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={`${(score / 100) * c} ${c}`}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center font-mono-num text-sm font-bold" style={{ color }}>
        {score}
      </span>
    </div>
  );
}

export function TraderAvatar({ initials, accent, size = 40 }: { initials: string; accent: string; size?: number }) {
  return (
    <span
      className="grid shrink-0 place-items-center rounded-xl font-bold text-slate-950"
      style={{ width: size, height: size, background: `linear-gradient(135deg, ${accent}, ${accent}99)`, fontSize: size * 0.36 }}
    >
      {initials}
    </span>
  );
}
