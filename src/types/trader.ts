import type { LocalizedText } from "./i18n";

export type Market = "crypto" | "forex" | "gold" | "spot";
export type RiskLevel = "low" | "medium" | "high" | "extreme";
export type TradeDirection = "LONG" | "SHORT";

export interface Trade {
  id: string;
  symbol: string;
  market: Market;
  direction: TradeDirection;
  leverage: number;
  entryPrice: number;
  exitPrice: number;
  /** Margin committed, in USD */
  marginUsd: number;
  /** Margin as a share of master equity at open (0-1) */
  marginPct: number;
  pnlUsd: number;
  /** PnL as % of margin */
  pnlPct: number;
  equityAfter: number;
  openedAt: number;
  closedAt: number;
  plannedRR: number;
  /** Price distance (in %) of the take-profit */
  tpPct: number;
  /** Price distance (in %) of the stop loss; null = no stop used */
  slPct: number | null;
  /** Max adverse excursion: worst floating loss, as % of equity */
  maePct: number;
}

export interface SimProfile {
  /** Positive drift in the position's favour, in units of sigma */
  edge: number;
  /** Probability per position per tick of a violent adverse jump */
  tailProb: number;
  tailMovePct: number;
  useStopLoss: boolean;
}

export interface MasterTrader {
  id: string;
  name: string;
  handle: string;
  initials: string;
  accent: string;
  strategy: LocalizedText;
  bio: LocalizedText;
  markets: Market[];
  spotOnly: boolean;
  halal: boolean;
  apiVerified: boolean;
  startEquity: number;
  followers: number;
  aumUsd: number;
  profitSharePct: number;
  tags: string[];
  sim: SimProfile;
  periodStart: number;
  periodEnd: number;
  trades: Trade[];
}

export type FlagCode =
  | "API_VERIFIED"
  | "API_UNVERIFIED"
  | "MARTINGALE"
  | "HIGH_LEVERAGE"
  | "TAIL_RISK"
  | "DEEP_FLOATING_DD"
  | "SPOT_ONLY"
  | "ZERO_LEVERAGE"
  | "LOW_SAMPLE"
  | "CONSISTENT"
  | "NO_STOP_LOSS";

export type FlagSeverity = "ok" | "info" | "warn" | "critical";

export interface RiskFlag {
  code: FlagCode;
  severity: FlagSeverity;
  detail?: string;
}

export interface TraderMetrics {
  netRoiPct: number;
  totalPnl: number;
  endEquity: number;
  winRatePct: number;
  profitFactor: number;
  maxDrawdownPct: number;
  worstFloatingDdPct: number;
  sharpe: number;
  avgRR: number;
  avgWinUsd: number;
  avgLossUsd: number;
  tradeCount: number;
  avgLeverage: number;
  maxLeverage: number;
  positiveDaysPct: number;
  avgHoldHours: number;
  bestTradePct: number;
  worstTradePct: number;
  martingaleStreak: number;
  trustScore: number;
  riskLevel: RiskLevel;
}

export interface EquityPoint {
  t: number;
  equity: number;
}
export interface DrawdownPoint {
  t: number;
  ddPct: number;
}

export interface TraderAnalysis {
  metrics: TraderMetrics;
  flags: RiskFlag[];
  equity: EquityPoint[];
  drawdown: DrawdownPoint[];
}

export type TraderSortKey = "roi" | "trust" | "sharpe" | "mdd" | "winRate" | "followers" | "aum";

export interface TraderFilters {
  market: "all" | Market;
  risk: "all" | RiskLevel;
  minTrust: number;
  search: string;
  sort: TraderSortKey;
}
