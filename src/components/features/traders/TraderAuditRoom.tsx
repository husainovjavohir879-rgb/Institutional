"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Copy, Leaf, Users } from "lucide-react";
import type { MasterTrader } from "@/types/trader";
import type { TranslationKey } from "@/types/i18n";
import { GlassCard, SectionTitle } from "@/components/ui/GlassCard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Controls";
import { EquityCurveSVG } from "@/components/charts/EquityCurveSVG";
import { DrawdownSVG } from "@/components/charts/DrawdownSVG";
import { WinLossHistogramSVG } from "@/components/charts/WinLossHistogramSVG";
import { RiskFlagsPanel } from "./RiskFlags";
import { RISK_TONE } from "./TraderCard";
import { TraderAvatar, TrustGauge } from "./TrustGauge";
import { CopyConfigModal } from "./CopyConfigModal";
import { AIAuditPanel } from "@/components/features/ai/AIAuditPanel";
import { analyzeTrader } from "@/services/analytics.service";
import { useTranslation } from "@/i18n";
import { cn, fmtDateTime, fmtPct, fmtPrice, fmtUsd, pnlColor } from "@/lib/utils";

const PAGE = 20;

export function TraderAuditRoom({ trader }: { trader: MasterTrader }) {
  const { t, lang } = useTranslation();
  const a = useMemo(() => analyzeTrader(trader), [trader]);
  const m = a.metrics;
  const [copyOpen, setCopyOpen] = useState(false);
  const [shown, setShown] = useState(PAGE);

  const rows = useMemo(() => {
    const asc = [...trader.trades].sort((x, y) => x.openedAt - y.openedAt);
    const escalated = new Set<string>();
    for (let i = 1; i < asc.length; i++) if (asc[i - 1].pnlUsd < 0 && asc[i].marginUsd >= asc[i - 1].marginUsd * 1.6) escalated.add(asc[i].id);
    return [...trader.trades].sort((x, y) => y.closedAt - x.closedAt).map((tr) => ({ tr, escalated: escalated.has(tr.id) }));
  }, [trader]);

  const distribution = useMemo(() => trader.trades.map((tr) => (tr.pnlUsd / Math.max(1, tr.equityAfter - tr.pnlUsd)) * 100), [trader]);

  const kpis: [string, string, string][] = [
    [t("metric.roi"), fmtPct(m.netRoiPct, 2, true), pnlColor(m.netRoiPct)],
    [t("metric.pnl"), fmtUsd(m.totalPnl, { sign: true, digits: 0 }), pnlColor(m.totalPnl)],
    [t("metric.winRate"), fmtPct(m.winRatePct, 1), "text-slate-100"],
    [t("metric.pf"), m.profitFactor.toFixed(2), "text-slate-100"],
    [t("metric.mdd"), fmtPct(m.maxDrawdownPct, 1), m.maxDrawdownPct > 15 ? "text-rose-400" : "text-slate-100"],
    [t("metric.floatingDd"), fmtPct(m.worstFloatingDdPct, 1), m.worstFloatingDdPct > 25 ? "text-rose-400" : "text-slate-100"],
    [t("metric.sharpe"), m.sharpe.toFixed(2), "text-slate-100"],
    [t("metric.rr"), `1:${m.avgRR.toFixed(2)}`, m.avgRR < 0.5 ? "text-amber-300" : "text-slate-100"],
    [t("metric.avgLev"), `${m.avgLeverage.toFixed(1)}x`, m.avgLeverage >= 15 ? "text-amber-300" : "text-slate-100"],
    [t("metric.trades"), `${m.tradeCount}`, "text-slate-100"],
  ];

  return (
    <div className="space-y-5">
      <Link href="/" className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-100">
        <ArrowLeft size={14} /> {t("audit.back")}
      </Link>

      <GlassCard glow={a.flags.some((f) => f.severity === "critical") ? "rose" : "none"}>
        <div className="flex flex-wrap items-start gap-4">
          <TraderAvatar initials={trader.initials} accent={trader.accent} size={56} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-slate-50">{trader.name}</h1>
              <Badge tone={RISK_TONE[m.riskLevel]}>{t(`risk.${m.riskLevel}` as TranslationKey)}</Badge>
              {trader.halal && <Badge tone="good" icon={<Leaf size={10} />}>{t("badge.halal")}</Badge>}
              {trader.spotOnly && <Badge tone="gold">{t("badge.spotOnly")}</Badge>}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">{trader.handle} · {trader.strategy[lang]}</div>
            <p className="mt-2 max-w-3xl text-[13px] leading-relaxed text-slate-300">{trader.bio[lang]}</p>
            <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-400">
              <span className="flex items-center gap-1"><Users size={13} /> {trader.followers.toLocaleString("en-US")} {t("audit.followers")}</span>
              <span>AUM {fmtUsd(trader.aumUsd, { compact: true, digits: 1 })}</span>
              <span>{t("audit.profitShare")}: {trader.profitSharePct}%</span>
              <span>{t("audit.period")}: {fmtDateTime(trader.periodStart).replace(/ UTC$/, "")} → {fmtDateTime(trader.periodEnd).replace(/ UTC$/, "")}</span>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-center">
              <TrustGauge score={m.trustScore} size={72} />
              <div className="mt-1 text-[10px] uppercase tracking-wider text-slate-500">{t("metric.trust")}</div>
            </div>
            <Button variant="primary" size="md" icon={<Copy size={15} />} onClick={() => setCopyOpen(true)}>
              {t("card.copy")}
            </Button>
          </div>
        </div>
      </GlassCard>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
        {kpis.map(([label, value, cls]) => (
          <GlassCard key={label} className="!p-3">
            <div className="text-[10px] uppercase tracking-wider text-slate-500">{label}</div>
            <div className={cn("font-mono-num mt-1 text-lg font-bold", cls)}>{value}</div>
          </GlassCard>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_400px]">
        <div className="min-w-0 space-y-5">
          <GlassCard>
            <SectionTitle right={<span className="text-[11px] text-slate-500">{t("chart.start")}: {fmtUsd(trader.startEquity, { digits: 0 })}</span>}>{t("chart.equity")}</SectionTitle>
            <EquityCurveSVG points={a.equity} startEquity={trader.startEquity} />
          </GlassCard>
          <GlassCard>
            <SectionTitle right={<span className="text-[11px] text-rose-300">{t("metric.mdd")}: {fmtPct(m.maxDrawdownPct, 2)}</span>}>{t("chart.drawdown")}</SectionTitle>
            <DrawdownSVG points={a.drawdown} />
          </GlassCard>
          <GlassCard>
            <SectionTitle>{t("chart.distribution")}</SectionTitle>
            <WinLossHistogramSVG values={distribution} />
          </GlassCard>

          <GlassCard padded={false} className="overflow-hidden">
            <div className="p-4 pb-2"><SectionTitle className="!mb-0">{t("audit.history")} ({rows.length})</SectionTitle></div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead>
                  <tr className="border-y border-white/[0.07] text-[10px] uppercase tracking-wider text-slate-500">
                    {[t("table.closed"), t("table.symbol"), t("table.side"), t("table.lev"), t("table.margin"), t("table.entry"), t("table.exit"), t("table.pnl"), t("table.mae")].map((h, i) => (
                      <th key={i} className={cn("px-3 py-2 font-medium", i >= 3 && "text-right")}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, shown).map(({ tr, escalated }) => (
                    <tr key={tr.id} className={cn("border-b border-white/[0.04] hover:bg-white/[0.03]", escalated && "bg-rose-500/[0.06]")}>
                      <td className="whitespace-nowrap px-3 py-2 text-slate-400">{fmtDateTime(tr.closedAt).replace(" UTC", "")}</td>
                      <td className="px-3 py-2 font-medium text-slate-200">{tr.symbol}</td>
                      <td className="px-3 py-2"><Badge tone={tr.direction === "LONG" ? "good" : "bad"}>{tr.direction}</Badge></td>
                      <td className="px-3 py-2 text-right font-mono-num">{tr.leverage}x</td>
                      <td className="px-3 py-2 text-right font-mono-num">
                        {fmtUsd(tr.marginUsd, { digits: 0 })}
                        {escalated && <Badge tone="bad" className="ml-1.5">{t("table.escalated")}</Badge>}
                      </td>
                      <td className="px-3 py-2 text-right font-mono-num text-slate-400">{fmtPrice(tr.entryPrice)}</td>
                      <td className="px-3 py-2 text-right font-mono-num text-slate-400">{fmtPrice(tr.exitPrice)}</td>
                      <td className={cn("px-3 py-2 text-right font-mono-num font-semibold", pnlColor(tr.pnlUsd))}>
                        {fmtUsd(tr.pnlUsd, { sign: true })} <span className="text-[10px] opacity-70">({fmtPct(tr.pnlPct, 1, true)})</span>
                      </td>
                      <td className={cn("px-3 py-2 text-right font-mono-num", tr.maePct >= 20 ? "text-rose-400" : "text-slate-500")}>{fmtPct(tr.maePct, 1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {shown < rows.length && (
              <div className="p-3 text-center">
                <Button size="sm" variant="ghost" onClick={() => setShown((s) => s + PAGE)}>{t("audit.showMore")}</Button>
              </div>
            )}
          </GlassCard>
        </div>

        <div className="min-w-0 space-y-5">
          <AIAuditPanel trader={trader} analysis={a} />
          <GlassCard>
            <SectionTitle>{t("audit.flags")}</SectionTitle>
            <RiskFlagsPanel flags={a.flags} />
          </GlassCard>
        </div>
      </div>

      <CopyConfigModal trader={trader} open={copyOpen} onClose={() => setCopyOpen(false)} />
    </div>
  );
}
