import type { TradeDirection, Market } from "./trader";

export type SizingMode = "proportional" | "fixed";

export interface CopyConfig {
  traderId: string;
  allocation: number;
  sizingMode: SizingMode;
  fixedMarginUsd: number;
  /** Circuit breaker: trailing equity drawdown limit (%) */
  maxDrawdownPct: number;
  maxLeverage: number;
  slippagePct: number;
  /** Lock profits & stop when copy ROI >= this (%), null = disabled */
  takeProfitLockPct: number | null;
}

export type CopyStatus = "active" | "paused" | "stopped_breaker" | "tp_locked" | "closed";
export type CloseReason = "tp" | "sl" | "manual" | "breaker" | "liquidation" | "tp_lock" | "cycle";

export interface CopiedPosition {
  id: string;
  copyId: string;
  sourceTradeId: string;
  symbol: string;
  market: Market;
  direction: TradeDirection;
  entryPrice: number;
  markPrice: number;
  masterLeverage: number;
  leverage: number;
  marginUsd: number;
  notionalUsd: number;
  tpPct: number;
  slPct: number | null;
  openedAt: number;
  ageTicks: number;
  slippagePct: number;
}

export interface ClosedPosition {
  id: string;
  copyId: string;
  symbol: string;
  direction: TradeDirection;
  entryPrice: number;
  exitPrice: number;
  leverage: number;
  marginUsd: number;
  pnlUsd: number;
  reason: CloseReason;
  openedAt: number;
  closedAt: number;
}

export interface CopyBot {
  id: string;
  traderId: string;
  traderName: string;
  config: CopyConfig;
  status: CopyStatus;
  createdAt: number;
  startAllocation: number;
  /** Free cash inside the copy account */
  cash: number;
  /** High-water mark used for performance fee */
  highWaterMark: number;
  peakEquity: number;
  feesPaid: number;
  profitSharePct: number;
  ticks: number;
  skippedTrades: number;
  stopReason?: string;
  stoppedAt?: number;
  positions: CopiedPosition[];
  closed: ClosedPosition[];
}

export type CopyEventKind =
  | "open"
  | "close"
  | "breaker"
  | "tp_lock"
  | "slippage_reject"
  | "liquidation"
  | "fee"
  | "no_funds";

export interface CopyEvent {
  kind: CopyEventKind;
  copyId: string;
  traderName: string;
  symbol?: string;
  amount?: number;
  text?: string;
}

export interface CopySizing {
  marginUsd: number;
  leverage: number;
  notionalUsd: number;
  leverageCapped: boolean;
  marginCapped: boolean;
  ratio: number;
}

export interface BotSummary {
  floatingPnl: number;
  marginUsed: number;
  equity: number;
  roiPct: number;
  drawdownPct: number;
  equityFloor: number;
  accruedFee: number;
  realizedPnl: number;
}

export interface MirroredPosition {
  id: string;
  signalId: string;
  symbol: string;
  direction: TradeDirection;
  entryPrice: number;
  marginUsd: number;
  leverage: number;
  openedAt: number;
  status: "open" | "closed";
  exitPrice?: number;
  pnlUsd?: number;
  closedAt?: number;
}
