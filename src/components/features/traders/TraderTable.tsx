"use client";

import Link from "next/link";
import { Copy } from "lucide-react";
import type { MasterTrader } from "@/types/trader";
import type { TranslationKey } from "@/types/i18n";
import { GlassCard } from "@/components/ui/GlassCard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Controls";
import { SparklineSVG, downsample } from "@/components/charts/SparklineSVG";
import { RiskFlagChips } from "./RiskFlags";
import { RISK_TONE } from "./TraderCard";
import { TraderAvatar, TrustGauge } from "./TrustGauge";
import { analyzeTrader } from "@/services/analytics.service";
import { useTranslation } from "@/i18n";
import { fmtPct, pnlColor } from "@/lib/utils";

export function TraderTable({ traders, onCopy }: { traders: MasterTrader[]; onCopy: (t: MasterTrader) => void }) {
  const { t, lang } = useTranslation();
  return (
    <GlassCard padded={false} className="overflow-x-auto">
      <table className="w-full min-w-[980px] text-left text-xs">
        <thead>
          <tr className="border-b border-white/[0.07] text-[10px] uppercase tracking-wider text-slate-500">
            <th className="px-4 py-3 font-medium">{t("table.trader")}</th>
            <th className="px-2 py-3 font-medium">{t("metric.trust")}</th>
            <th className="px-2 py-3 text-right font-medium">{t("metric.roi")}</th>
            <th className="px-2 py-3 text-right font-medium">{t("metric.winRate")}</th>
            <th className="px-2 py-3 text-right font-medium">{t("metric.mdd")}</th>
            <th className="px-2 py-3 text-right font-medium">{t("metric.sharpe")}</th>
            <th className="px-2 py-3 text-right font-medium">{t("metric.pf")}</th>
            <th className="px-2 py-3 font-medium">30D</th>
            <th className="px-2 py-3 font-medium">{t("table.flags")}</th>
            <th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody>
          {traders.map((tr) => {
            const a = analyzeTrader(tr);
            const m = a.metrics;
            return (
              <tr key={tr.id} className="border-b border-white/[0.05] transition hover:bg-white/[0.03]">
                <td className="px-4 py-3">
                  <Link href={`/traders/${tr.id}`} className="flex items-center gap-2.5">
                    <TraderAvatar initials={tr.initials} accent={tr.accent} size={32} />
                    <span>
                      <span className="block font-semibold text-slate-100">{tr.name}</span>
                      <span className="block text-[11px] text-slate-500">{tr.strategy[lang]}</span>
                    </span>
                  </Link>
                </td>
                <td className="px-2 py-3">
                  <div className="flex items-center gap-2">
                    <TrustGauge score={m.trustScore} size={38} />
                    <Badge tone={RISK_TONE[m.riskLevel]}>{t(`risk.${m.riskLevel}` as TranslationKey)}</Badge>
                  </div>
                </td>
                <td className={`px-2 py-3 text-right font-mono-num font-semibold ${pnlColor(m.netRoiPct)}`}>{fmtPct(m.netRoiPct, 1, true)}</td>
                <td className="px-2 py-3 text-right font-mono-num">{fmtPct(m.winRatePct, 0)}</td>
                <td className={`px-2 py-3 text-right font-mono-num ${m.maxDrawdownPct > 15 ? "text-rose-400" : ""}`}>{fmtPct(m.maxDrawdownPct, 1)}</td>
                <td className="px-2 py-3 text-right font-mono-num">{m.sharpe.toFixed(2)}</td>
                <td className="px-2 py-3 text-right font-mono-num">{m.profitFactor.toFixed(2)}</td>
                <td className="px-2 py-3"><SparklineSVG data={downsample(a.equity.map((p) => p.equity), 32)} width={90} height={28} /></td>
                <td className="max-w-[240px] px-2 py-3"><RiskFlagChips flags={a.flags} limit={2} /></td>
                <td className="px-4 py-3 text-right">
                  <Button size="sm" variant="primary" icon={<Copy size={12} />} onClick={() => onCopy(tr)}>{t("card.copy")}</Button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </GlassCard>
  );
}
