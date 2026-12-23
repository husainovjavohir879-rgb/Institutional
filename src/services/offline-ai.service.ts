import type { AllocationPlan, AuditResult, RiskAppetite, RiskGrade } from "@/types/ai";
import type { MasterTrader, TraderAnalysis } from "@/types/trader";
import type { TranslateFn, TranslationKey } from "@/types/i18n";
import { clamp, round } from "@/lib/utils";

/**
 * Deterministic "offline quant engine" fallback. Used only when no OpenAI key is configured
 * or the AI call fails — it explains the same hidden risks using the analytics flags.
 */

function flagText(code: string, detail: string | undefined, t: TranslateFn): string {
  return t(`flag.${code}.desc` as TranslationKey, { detail: detail ?? "" });
}

export function heuristicAudit(trader: MasterTrader, a: TraderAnalysis, t: TranslateFn): AuditResult {
  const m = a.metrics;
  const critical = a.flags.filter((f) => f.severity === "critical");
  const warns = a.flags.filter((f) => f.severity === "warn");
  const verdict: AuditResult["verdict"] = critical.length || m.trustScore < 40 ? "AVOID" : warns.length || m.trustScore < 70 ? "CAUTION" : "RECOMMENDED";
  const riskGrade: RiskGrade = m.trustScore >= 85 ? "A" : m.trustScore >= 70 ? "B" : m.trustScore >= 55 ? "C" : m.trustScore >= 35 ? "D" : "F";

  const hiddenDangers = [...critical, ...warns].map((f) => flagText(f.code, f.detail, t));
  const strengths: string[] = [];
  if (m.sharpe >= 2) strengths.push(t("off.strength.sharpe", { v: m.sharpe.toFixed(2) }));
  if (m.maxDrawdownPct < 6) strengths.push(t("off.strength.mdd", { v: m.maxDrawdownPct.toFixed(1) }));
  if (m.profitFactor >= 2 && m.profitFactor < 99) strengths.push(t("off.strength.pf", { v: m.profitFactor.toFixed(2) }));
  if (m.positiveDaysPct >= 65) strengths.push(t("off.strength.consistency", { v: m.positiveDaysPct.toFixed(0) }));
  if (m.maxLeverage <= 1) strengths.push(t("off.strength.noLeverage"));
  if (m.avgRR >= 2) strengths.push(t("off.strength.rr", { v: m.avgRR.toFixed(2) }));
  if (trader.apiVerified) strengths.push(t("off.strength.verified"));

  const suitabilityAdvice = t(verdict === "AVOID" ? "off.suit.avoid" : verdict === "CAUTION" ? "off.suit.caution" : "off.suit.ok");
  const summary = t("off.summary", {
    name: trader.name,
    trust: m.trustScore,
    roi: m.netRoiPct.toFixed(1),
    mdd: m.maxDrawdownPct.toFixed(1),
    wr: m.winRatePct.toFixed(0),
    floating: m.worstFloatingDdPct.toFixed(0),
  });
  return { verdict, riskGrade, hiddenDangers, strengths, suitabilityAdvice, summary };
}

const CAPS: Record<RiskAppetite, number> = { conservative: 35, balanced: 40, aggressive: 50 };
const CASH: Record<RiskAppetite, number> = { conservative: 25, balanced: 10, aggressive: 3 };
const ALLOWED: Record<RiskAppetite, string[]> = {
  conservative: ["low"],
  balanced: ["low", "medium"],
  aggressive: ["low", "medium", "high"],
};

export function heuristicAllocation(
  items: { trader: MasterTrader; analysis: TraderAnalysis }[],
  risk: RiskAppetite,
  halalOnly: boolean,
  t: TranslateFn,
): AllocationPlan {
  const dangerous = items.filter((i) => i.analysis.flags.some((f) => f.code === "MARTINGALE" || f.code === "TAIL_RISK"));
  let eligible = items.filter((i) => !dangerous.includes(i) && ALLOWED[risk].includes(i.analysis.metrics.riskLevel));
  if (halalOnly) eligible = eligible.filter((i) => i.trader.halal);
  if (risk === "conservative" && eligible.length < 2 && !halalOnly) {
    eligible = items.filter((i) => !dangerous.includes(i) && ["low", "medium"].includes(i.analysis.metrics.riskLevel)).slice(0, 3);
  }
  const weights = eligible.map((i) => Math.pow(Math.max(1, i.analysis.metrics.trustScore), 2) / (1 + i.analysis.metrics.maxDrawdownPct / 10));
  const wSum = weights.reduce((a, b) => a + b, 0);
  const investable = 100 - CASH[risk];
  let allocations = eligible.map((i, idx) => ({
    traderId: i.trader.id,
    percent: round(Math.min(CAPS[risk], (weights[idx] / (wSum || 1)) * investable), 1),
    reasoning: t("off.alloc.reason", {
      trust: i.analysis.metrics.trustScore,
      mdd: i.analysis.metrics.maxDrawdownPct.toFixed(1),
      roi: i.analysis.metrics.netRoiPct.toFixed(1),
    }),
  }));
  if (halalOnly) allocations = allocations.map((x) => ({ ...x, percent: round(clamp(x.percent, 0, 100), 1) }));
  const used = allocations.reduce((a, b) => a + b.percent, 0);
  const warnings: string[] = [];
  if (dangerous.length) warnings.push(t("off.alloc.excluded", { names: dangerous.map((d) => d.trader.name).join(", ") }));
  if (!allocations.length) warnings.push(t("off.alloc.none"));
  if (halalOnly && allocations.length < 2) warnings.push(t("off.alloc.halalNarrow"));
  return {
    allocations,
    cashReservePct: round(100 - used, 1),
    expectedRisk: t(`off.alloc.risk.${risk}` as TranslationKey),
    warnings,
    summary: t("off.alloc.summary", { n: allocations.length, cash: round(100 - used, 1) }),
  };
}
