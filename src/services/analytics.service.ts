import type {
  DrawdownPoint,
  EquityPoint,
  FlagCode,
  MasterTrader,
  RiskFlag,
  RiskLevel,
  Trade,
  TraderAnalysis,
  TraderFilters,
  TraderMetrics,
} from "@/types/trader";
import { clamp, mean, round, stdDev } from "@/lib/utils";

const DAY = 86_400_000;

/* ------------------------------ Equity & drawdown ---------------------------- */

export function buildEquitySeries(trader: MasterTrader): EquityPoint[] {
  const sorted = [...trader.trades].sort((a, b) => a.closedAt - b.closedAt);
  const pts: EquityPoint[] = [{ t: trader.periodStart, equity: trader.startEquity }];
  let eq = trader.startEquity;
  for (const tr of sorted) {
    eq += tr.pnlUsd;
    pts.push({ t: tr.closedAt, equity: round(eq, 2) });
  }
  pts.push({ t: trader.periodEnd, equity: round(eq, 2) });
  return pts;
}

export function buildDrawdownSeries(equity: EquityPoint[]): DrawdownPoint[] {
  let peak = -Infinity;
  return equity.map((p) => {
    peak = Math.max(peak, p.equity);
    return { t: p.t, ddPct: peak > 0 ? ((peak - p.equity) / peak) * 100 : 0 };
  });
}

export function maxDrawdownPct(dd: DrawdownPoint[]): number {
  return dd.reduce((m, p) => Math.max(m, p.ddPct), 0);
}

/** End-of-day equity values (forward-filled) -> simple daily returns */
export function dailyReturns(trader: MasterTrader): number[] {
  const sorted = [...trader.trades].sort((a, b) => a.closedAt - b.closedAt);
  const days = Math.round((trader.periodEnd - trader.periodStart) / DAY);
  const out: number[] = [];
  let eq = trader.startEquity;
  let idx = 0;
  for (let d = 1; d <= days; d++) {
    const dayEnd = trader.periodStart + d * DAY;
    const prev = eq;
    while (idx < sorted.length && sorted[idx].closedAt <= dayEnd) {
      eq += sorted[idx].pnlUsd;
      idx++;
    }
    out.push(prev > 0 ? (eq - prev) / prev : 0);
  }
  return out;
}

/** Period (30D) Sharpe ratio, rf = 0: mean/std of daily returns scaled by sqrt(#days). */
export function sharpeRatio(returns: number[]): number {
  const sd = stdDev(returns);
  if (sd === 0) return 0;
  return (mean(returns) / sd) * Math.sqrt(returns.length);
}

/* --------------------------------- Martingale -------------------------------- */

export interface MartingaleScan {
  detected: boolean;
  /** Longest chain of consecutive size escalations after losing trades */
  streak: number;
  maxSizeMultiple: number;
}

export function detectMartingale(trades: Trade[]): MartingaleScan {
  const sorted = [...trades].sort((a, b) => a.openedAt - b.openedAt);
  let streak = 0;
  let best = 0;
  let maxMultiple = 1;
  let chainBase = 0;
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const cur = sorted[i];
    const escalated = prev.pnlUsd < 0 && cur.marginUsd >= prev.marginUsd * 1.6;
    if (escalated) {
      if (streak === 0) chainBase = prev.marginUsd;
      streak += 1;
      best = Math.max(best, streak);
      maxMultiple = Math.max(maxMultiple, cur.marginUsd / chainBase);
    } else {
      streak = 0;
    }
  }
  return { detected: best >= 3, streak: best, maxSizeMultiple: round(maxMultiple, 1) };
}

/* ---------------------------------- Metrics ---------------------------------- */

export function computeMetrics(trader: MasterTrader): TraderMetrics {
  const trades = trader.trades;
  const equity = buildEquitySeries(trader);
  const dd = buildDrawdownSeries(equity);
  const mdd = maxDrawdownPct(dd);
  const wins = trades.filter((t) => t.pnlUsd > 0);
  const losses = trades.filter((t) => t.pnlUsd < 0);
  const grossWin = wins.reduce((a, t) => a + t.pnlUsd, 0);
  const grossLoss = Math.abs(losses.reduce((a, t) => a + t.pnlUsd, 0));
  const totalPnl = grossWin - grossLoss;
  const endEquity = trader.startEquity + totalPnl;
  const avgWinUsd = wins.length ? grossWin / wins.length : 0;
  const avgLossUsd = losses.length ? grossLoss / losses.length : 0;
  const returns = dailyReturns(trader);
  const active = returns.filter((r) => Math.abs(r) > 1e-9);
  const martingale = detectMartingale(trades);
  const levs = trades.map((t) => t.leverage);

  const partial = {
    netRoiPct: (totalPnl / trader.startEquity) * 100,
    totalPnl,
    endEquity,
    winRatePct: trades.length ? (wins.length / trades.length) * 100 : 0,
    profitFactor: grossLoss === 0 ? 99 : Math.min(99, grossWin / grossLoss),
    maxDrawdownPct: mdd,
    worstFloatingDdPct: Math.max(mdd, ...trades.map((t) => t.maePct)),
    sharpe: sharpeRatio(returns),
    avgRR: avgLossUsd > 0 ? avgWinUsd / avgLossUsd : avgWinUsd > 0 ? 9.99 : 0,
    avgWinUsd,
    avgLossUsd,
    tradeCount: trades.length,
    avgLeverage: mean(levs),
    maxLeverage: Math.max(1, ...levs),
    positiveDaysPct: active.length ? (active.filter((r) => r > 0).length / active.length) * 100 : 0,
    avgHoldHours: mean(trades.map((t) => (t.closedAt - t.openedAt) / 3_600_000)),
    bestTradePct: Math.max(0, ...trades.map((t) => (t.pnlUsd / (t.equityAfter - t.pnlUsd)) * 100)),
    worstTradePct: Math.min(0, ...trades.map((t) => (t.pnlUsd / (t.equityAfter - t.pnlUsd)) * 100)),
    martingaleStreak: martingale.streak,
  };
  const flags = computeFlags(trader, { ...partial, trustScore: 0, riskLevel: "low" }, martingale);
  const trustScore = computeTrustScore(trader, partial, flags);
  const riskLevel = computeRiskLevel(partial, flags);
  return { ...partial, trustScore, riskLevel };
}

/* ----------------------------------- Flags ----------------------------------- */

export function computeFlags(trader: MasterTrader, m: TraderMetrics, mart: MartingaleScan): RiskFlag[] {
  const flags: RiskFlag[] = [];
  const add = (code: FlagCode, severity: RiskFlag["severity"], detail?: string) => flags.push({ code, severity, detail });

  if (trader.apiVerified) add("API_VERIFIED", "ok");
  else add("API_UNVERIFIED", "warn");

  if (mart.detected) add("MARTINGALE", "critical", `${mart.streak}× / ${mart.maxSizeMultiple}x`);

  const tail = m.winRatePct >= 85 && m.avgWinUsd > 0 && m.avgLossUsd / m.avgWinUsd >= 5;
  if (tail) add("TAIL_RISK", "critical", `${(m.avgLossUsd / m.avgWinUsd).toFixed(1)}x`);

  if (m.avgLeverage >= 30) add("HIGH_LEVERAGE", "critical", `${m.avgLeverage.toFixed(0)}x / ${m.maxLeverage}x`);
  else if (m.avgLeverage >= 15) add("HIGH_LEVERAGE", "warn", `${m.avgLeverage.toFixed(0)}x / ${m.maxLeverage}x`);

  if (m.worstFloatingDdPct >= 25) add("DEEP_FLOATING_DD", "critical", `${m.worstFloatingDdPct.toFixed(1)}%`);
  else if (m.worstFloatingDdPct >= 12) add("DEEP_FLOATING_DD", "warn", `${m.worstFloatingDdPct.toFixed(1)}%`);

  const noSl = trader.trades.filter((t) => t.slPct === null).length / Math.max(1, trader.trades.length);
  if (noSl >= 0.5) add("NO_STOP_LOSS", "warn", `${(noSl * 100).toFixed(0)}%`);

  if (trader.spotOnly) add("SPOT_ONLY", "ok");
  if (m.maxLeverage <= 1) add("ZERO_LEVERAGE", "ok");
  if (m.tradeCount < 25) add("LOW_SAMPLE", "info", String(m.tradeCount));
  if (m.positiveDaysPct >= 65 && m.maxDrawdownPct < 5 && !mart.detected) add("CONSISTENT", "ok", `${m.positiveDaysPct.toFixed(0)}%`);
  return flags;
}

/* -------------------------------- Trust score -------------------------------- */

export function computeTrustScore(
  trader: MasterTrader,
  m: Omit<TraderMetrics, "trustScore" | "riskLevel">,
  flags: RiskFlag[],
): number {
  const sharpeScore = (clamp(m.sharpe, 0, 6) / 6) * 20;
  const ddScore = clamp(1 - m.maxDrawdownPct / 25, 0, 1) * 25;
  const pfScore = clamp((m.profitFactor - 1) / 1.5, 0, 1) * 15;
  const consistency = (m.positiveDaysPct / 100) * 15;
  const sample = clamp(m.tradeCount / 60, 0, 1) * 5;
  const verified = trader.apiVerified ? 10 : 0;
  const levScore = clamp(1 - (m.avgLeverage - 1) / 24, 0, 1) * 10;
  let score = sharpeScore + ddScore + pfScore + consistency + sample + verified + levScore;

  for (const f of flags) {
    if (f.code === "MARTINGALE") score -= 26;
    if (f.code === "TAIL_RISK") score -= 12;
    if (f.code === "DEEP_FLOATING_DD") score -= f.severity === "critical" ? 8 : 4;
    if (f.code === "HIGH_LEVERAGE") score -= f.severity === "critical" ? 12 : 4;
    if (f.code === "NO_STOP_LOSS") score -= 5;
  }
  return Math.round(clamp(score, 0, 100));
}

export function computeRiskLevel(m: Omit<TraderMetrics, "trustScore" | "riskLevel">, flags: RiskFlag[]): RiskLevel {
  if (flags.some((f) => f.code === "MARTINGALE" || f.code === "TAIL_RISK")) return "extreme";
  if (m.maxDrawdownPct >= 15 || m.maxLeverage >= 30 || m.worstFloatingDdPct >= 30) return "high";
  if (m.maxDrawdownPct >= 6 || m.avgLeverage >= 10 || m.maxLeverage >= 15) return "medium";
  return "low";
}

/* ----------------------------- Cached full analysis -------------------------- */

const cache = new Map<string, TraderAnalysis>();

export function analyzeTrader(trader: MasterTrader): TraderAnalysis {
  const hit = cache.get(trader.id);
  if (hit) return hit;
  const equity = buildEquitySeries(trader);
  const drawdown = buildDrawdownSeries(equity);
  const metrics = computeMetrics(trader);
  const flags = computeFlags(trader, metrics, detectMartingale(trader.trades));
  const result = { metrics, flags, equity, drawdown };
  cache.set(trader.id, result);
  return result;
}

/* ------------------------------ Filter & leaderboard ------------------------- */

export const DEFAULT_FILTERS: TraderFilters = { market: "all", risk: "all", minTrust: 0, search: "", sort: "trust" };

export function filterAndSortTraders(traders: MasterTrader[], f: TraderFilters): MasterTrader[] {
  const q = f.search.trim().toLowerCase();
  const list = traders.filter((t) => {
    const a = analyzeTrader(t);
    if (f.market !== "all") {
      if (f.market === "spot") {
        if (!t.spotOnly && !t.halal) return false;
      } else if (!t.markets.includes(f.market)) return false;
    }
    if (f.risk !== "all" && a.metrics.riskLevel !== f.risk) return false;
    if (a.metrics.trustScore < f.minTrust) return false;
    if (q) {
      const hay = [t.name, t.handle, t.strategy.en, t.strategy.uz, t.strategy.ru, ...t.tags].join(" ").toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const key = (t: MasterTrader): number => {
    const m = analyzeTrader(t).metrics;
    switch (f.sort) {
      case "roi": return m.netRoiPct;
      case "trust": return m.trustScore;
      case "sharpe": return m.sharpe;
      case "mdd": return -m.maxDrawdownPct;
      case "winRate": return m.winRatePct;
      case "followers": return t.followers;
      case "aum": return t.aumUsd;
    }
  };
  return list.sort((a, b) => key(b) - key(a));
}

export function leaderboardSummary(traders: MasterTrader[]) {
  const analyses = traders.map(analyzeTrader);
  const n = Math.max(1, traders.length);
  return {
    count: traders.length,
    totalAum: traders.reduce((a, t) => a + t.aumUsd, 0),
    totalFollowers: traders.reduce((a, t) => a + t.followers, 0),
    avgTrust: analyses.reduce((a, x) => a + x.metrics.trustScore, 0) / n,
    avgRoi: analyses.reduce((a, x) => a + x.metrics.netRoiPct, 0) / n,
    flagged: analyses.filter((x) => x.flags.some((f) => f.severity === "critical")).length,
  };
}

export function trustTone(score: number): "good" | "mid" | "bad" {
  return score >= 70 ? "good" : score >= 45 ? "mid" : "bad";
}
