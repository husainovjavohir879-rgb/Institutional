import type { Market, TradeDirection } from "./trader";

export type SignalStatus = "ACTIVE" | "TP_HIT" | "SL_HIT";

export interface Signal {
  id: string;
  traderId: string;
  traderName: string;
  symbol: string;
  market: Market;
  direction: TradeDirection;
  entryLow: number;
  entryHigh: number;
  tp1: number;
  tp2: number;
  tp3: number;
  stopLoss: number;
  leverage: number;
  rr: number;
  verified: boolean;
  status: SignalStatus;
  /** Number of take-profit targets reached (0-3) */
  tpHit: number;
  currentPrice: number;
  note?: string;
  createdAt: number;
  source: "seed" | "user";
}

export interface PublishSignalInput {
  symbol: string;
  direction: TradeDirection;
  entryLow: number;
  entryHigh: number;
  tp1: number;
  tp2: number;
  tp3: number;
  stopLoss: number;
  leverage: number;
  note?: string;
}

export interface SignalGeometry {
  entryMid: number;
  riskPct: number;
  rewardPct: [number, number, number];
  rr: [number, number, number];
  headlineRR: number;
  valid: boolean;
  issues: string[];
}
