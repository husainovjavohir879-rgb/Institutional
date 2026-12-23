"use client";

import Link from "next/link";
import { ArrowUpRight, Copy, Leaf, Users } from "lucide-react";
import type { MasterTrader } from "@/types/trader";
import type { TranslationKey } from "@/types/i18n";
import { GlassCard } from "@/components/ui/GlassCard";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Controls";
import { SparklineSVG, downsample } from "@/components/charts/SparklineSVG";
import { RiskFlagChips } from "./RiskFlags";
import { TraderAvatar, TrustGauge } from "./TrustGauge";
import { analyzeTrader } from "@/services/analytics.service";
import { useTranslation } from "@/i18n";
import { cn, fmtCompact, fmtPct, fmtUsd, pnlColor } from "@/lib/utils";

export const RISK_TONE: Record<string, BadgeTone> = { low: "good", medium: "info", high: "warn", extreme: "bad" };

export function TraderCard({ trader, onCopy }: { trader: MasterTrader; onCopy: (t: MasterTrader) => void }) {
  const { t, lang } = useTranslation();
  const a = analyzeTrader(trader);
  const m = a.metrics;
  const spark = downsample(a.equity.map((p) => p.equity), 48);
  const danger = a.flags.some((f) => f.severity === "critical");

  const stats: [string, string, string?][] = [
    [t("metric.roi"), fmtPct(m.netRoiPct, 1, true), pnlColor(m.netRoiPct)],
    [t("metric.winRate"), fmtPct(m.winRatePct, 0), m.winRatePct >= 90 && danger ? "text-amber-300" : "text-slate-100"],
    [t("metric.mdd"), fmtPct(m.maxDrawdownPct, 1), m.maxDrawdownPct > 15 ? "text-rose-400" : "text-slate-100"],
    [t("metric.sharpe"), m.sharpe.toFixed(2)],
    [t("metric.pf"), m.profitFactor.toFixed(2)],
    [t("metric.rr"), `1:${m.avgRR.toFixed(2)}`],
  ];

  return (
    <GlassCard glow={danger ? "rose" : "none"} className="flex flex-col gap-3.5 transition hover:border-white/20">
      <div className="flex items-start gap-3">
        <TraderAvatar initials={trader.initials} accent={trader.accent} />
        <div className="min-w-0 flex-1">
          <Link href={`/traders/${trader.id}`} className="block truncate text-sm font-semibold text-slate-100 hover:text-emerald-300">
            {trader.name}
          </Link>
          <div className="truncate text-[11px] text-slate-500">{trader.handle}</div>
          <div className="mt-0.5 truncate text-xs text-slate-400">{trader.strategy[lang]}</div>
        </div>
        <TrustGauge score={m.trustScore} />
      </div>

      <div className="flex flex-wrap gap-1">
        <Badge tone={RISK_TONE[m.riskLevel]}>{t(`risk.${m.riskLevel}` as TranslationKey)}</Badge>
        {trader.halal && <Badge tone="good" icon={<Leaf size={10} />}>{t("badge.halal")}</Badge>}
        {trader.spotOnly && <Badge tone="gold">{t("badge.spotOnly")}</Badge>}
        {trader.markets.filter((x) => x !== "spot").map((mk) => (
          <Badge key={mk} tone="neutral">{t(`market.${mk}` as TranslationKey)}</Badge>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-950/50 px-3 py-2">
        <div>
          <div className="text-[10px] uppercase tracking-wider text-slate-500">{t("card.pnl30")}</div>
          <div className={cn("font-mono-num text-lg font-bold", pnlColor(m.totalPnl))}>{fmtUsd(m.totalPnl, { sign: true, digits: 0 })}</div>
        </div>
        <SparklineSVG data={spark} width={132} height={40} />
      </div>

      <dl className="grid grid-cols-3 gap-x-3 gap-y-2">
        {stats.map(([label, value, cls]) => (
          <div key={label}>
            <dt className="text-[10px] uppercase tracking-wider text-slate-500">{label}</dt>
            <dd className={cn("font-mono-num text-[13px] font-semibold", cls ?? "text-slate-100")}>{value}</dd>
          </div>
        ))}
      </dl>

      <RiskFlagChips flags={a.flags} limit={3} />

      <div className="mt-auto flex items-center justify-between border-t border-white/[0.06] pt-3">
        <div className="flex items-center gap-3 text-[11px] text-slate-500">
          <span className="flex items-center gap-1"><Users size={12} /> {fmtCompact(trader.followers)}</span>
          <span>AUM {fmtUsd(trader.aumUsd, { compact: true, digits: 1 })}</span>
          <span>{trader.profitSharePct}%</span>
        </div>
        <div className="flex gap-1.5">
          <Link
            href={`/traders/${trader.id}`}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-slate-300 transition hover:bg-white/[0.07]"
          >
            {t("card.audit")} <ArrowUpRight size={12} />
          </Link>
          <Button size="sm" variant="primary" icon={<Copy size={13} />} onClick={() => onCopy(trader)}>
            {t("card.copy")}
          </Button>
        </div>
      </div>
    </GlassCard>
  );
}
