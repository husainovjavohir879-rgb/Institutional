import type { TradeDirection } from "@/types/trader";

export interface ExchangeCredentials {
  apiKey: string;
  apiSecret: string;
}

export interface ExchangePermissions {
  read: boolean;
  trade: boolean;
  withdraw: boolean;
}

export type ExchangeErrorCode = "INVALID_FORMAT" | "WITHDRAW_ENABLED" | "TRADE_ENABLED" | "NETWORK";

export interface ExchangeConnectionResult {
  ok: boolean;
  exchangeId: string;
  accountId?: string;
  permissions?: ExchangePermissions;
  error?: ExchangeErrorCode;
  latencyMs?: number;
}

export interface ExchangeAccountSummary {
  equityUsd: number;
  availableUsd: number;
  unrealizedPnlUsd: number;
}

export interface ExchangePosition {
  symbol: string;
  direction: TradeDirection;
  size: number;
  entryPrice: number;
  markPrice: number;
  leverage: number;
  unrealizedPnlUsd: number;
}

export interface ExchangeFill {
  id: string;
  symbol: string;
  direction: TradeDirection;
  price: number;
  size: number;
  pnlUsd: number;
  ts: number;
}

/**
 * Read-only exchange connector. Core logic only ever depends on this interface, so a Binance,
 * Bybit, OKX or MetaTrader adapter can be dropped in without touching the copy/analytics engines.
 * Implementations MUST refuse credentials that carry withdrawal permissions.
 */
export interface IExchangeAdapter {
  readonly id: string;
  readonly displayName: string;
  validateCredentials(creds: ExchangeCredentials): Promise<ExchangeConnectionResult>;
  getAccountSummary(): Promise<ExchangeAccountSummary>;
  getOpenPositions(): Promise<ExchangePosition[]>;
  getRecentFills(limit?: number): Promise<ExchangeFill[]>;
}

export interface ExchangeDescriptor {
  id: string;
  displayName: string;
  /** false = adapter slot reserved, served by the mock adapter for now */
  live: boolean;
}
