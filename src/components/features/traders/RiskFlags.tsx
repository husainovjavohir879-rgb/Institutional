"use client";

import { AlertOctagon, BadgeCheck, CheckCircle2, Info, ShieldAlert, TriangleAlert } from "lucide-react";
import type { RiskFlag } from "@/types/trader";
import type { TranslationKey } from "@/types/i18n";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { Tooltip } from "@/components/ui/Tooltip";
import { useTranslation } from "@/i18n";
import { cn } from "@/lib/utils";

const TONE: Record<RiskFlag["severity"], BadgeTone> = { ok: "good", info: "info", warn: "warn", critical: "bad" };

function FlagIcon({ flag }: { flag: RiskFlag }) {
  if (flag.code === "API_VERIFIED") return <BadgeCheck size={11} />;
  if (flag.severity === "critical") return <AlertOctagon size={11} />;
  if (flag.severity === "warn") return <TriangleAlert size={11} />;
  if (flag.severity === "info") return <Info size={11} />;
  return <CheckCircle2 size={11} />;
}

/** Compact flag chips (cards). */
export function RiskFlagChips({ flags, limit }: { flags: RiskFlag[]; limit?: number }) {
  const { t } = useTranslation();
  const order = { critical: 0, warn: 1, info: 2, ok: 3 } as const;
  const sorted = [...flags].sort((a, b) => order[a.severity] - order[b.severity]);
  const shown = limit ? sorted.slice(0, limit) : sorted;
  return (
    <div className="flex flex-wrap gap-1">
      {shown.map((f) => (
        <Tooltip key={f.code} content={t(`flag.${f.code}.desc` as TranslationKey, { detail: f.detail ?? "" })}>
          <Badge tone={TONE[f.severity]} icon={<FlagIcon flag={f} />}>
            {t(`flag.${f.code}.title` as TranslationKey)}
          </Badge>
        </Tooltip>
      ))}
      {limit && sorted.length > limit && <Badge tone="neutral">+{sorted.length - limit}</Badge>}
    </div>
  );
}

/** Full explanatory flag panel (audit room). */
export function RiskFlagsPanel({ flags }: { flags: RiskFlag[] }) {
  const { t } = useTranslation();
  const order = { critical: 0, warn: 1, info: 2, ok: 3 } as const;
  const sorted = [...flags].sort((a, b) => order[a.severity] - order[b.severity]);
  return (
    <ul className="space-y-2">
      {sorted.map((f) => (
        <li
          key={f.code}
          className={cn(
            "flex gap-3 rounded-lg border p-3",
            f.severity === "critical" && "border-rose-500/35 bg-rose-500/[0.07]",
            f.severity === "warn" && "border-amber-500/30 bg-amber-500/[0.06]",
            f.severity === "info" && "border-sky-500/25 bg-sky-500/[0.05]",
            f.severity === "ok" && "border-emerald-500/20 bg-emerald-500/[0.04]",
          )}
        >
          <span className={cn("mt-0.5", f.severity === "critical" ? "text-rose-400" : f.severity === "warn" ? "text-amber-400" : f.severity === "info" ? "text-sky-400" : "text-emerald-400")}>
            {f.severity === "critical" ? <ShieldAlert size={16} /> : <FlagIcon flag={f} />}
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-100">{t(`flag.${f.code}.title` as TranslationKey)}</div>
            <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-400">{t(`flag.${f.code}.desc` as TranslationKey, { detail: f.detail ?? "" })}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
