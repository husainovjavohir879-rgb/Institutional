import type { PublishSignalInput, Signal, SignalGeometry } from "@/types/signal";
import type { TradeDirection } from "@/types/trader";
import { symbolDef } from "@/lib/market";
import { gauss, round, uid } from "@/lib/utils";

type GeoInput = Pick<PublishSignalInput, "direction" | "entryLow" | "entryHigh" | "tp1" | "tp2" | "tp3" | "stopLoss">;

/** Risk/Reward geometry of a signal, measured from the middle of the entry zone. */
export function computeSignalGeometry(s: GeoInput): SignalGeometry {
  const entryMid = (s.entryLow + s.entryHigh) / 2;
  const risk = Math.abs(entryMid - s.stopLoss);
  const rewards = [s.tp1, s.tp2, s.tp3].map((tp) => Math.abs(tp - entryMid)) as [number, number, number];
  const rr = rewards.map((r) => (risk > 0 ? round(r / risk, 2) : 0)) as [number, number, number];
  const issues: string[] = [];
  const long = s.direction === "LONG";
  if (long ? s.stopLoss >= s.entryLow : s.stopLoss <= s.entryHigh) issues.push("sl_wrong_side");
  if (long ? !(s.tp1 > s.entryHigh && s.tp2 > s.tp1 && s.tp3 > s.tp2) : !(s.tp1 < s.entryLow && s.tp2 < s.tp1 && s.tp3 < s.tp2))
    issues.push("tp_order");
  if (risk > 0 && rr[0] < 1) issues.push("rr_below_one");
  return {
    entryMid,
    riskPct: entryMid > 0 ? (risk / entryMid) * 100 : 0,
    rewardPct: rewards.map((r) => (entryMid > 0 ? (r / entryMid) * 100 : 0)) as [number, number, number],
    rr,
    headlineRR: rr[1],
    valid: !issues.includes("sl_wrong_side") && !issues.includes("tp_order"),
    issues,
  };
}

export interface PublishContext {
  traderId: string;
  traderName: string;
  verified: boolean;
}

export function publishSignal(input: PublishSignalInput, ctx: PublishContext, now = Date.now()): Signal {
  const geo = computeSignalGeometry(input);
  return {
    id: uid("sig"),
    traderId: ctx.traderId,
    traderName: ctx.traderName,
    symbol: input.symbol,
    market: symbolDef(input.symbol).market,
    direction: input.direction,
    entryLow: input.entryLow,
    entryHigh: input.entryHigh,
    tp1: input.tp1,
    tp2: input.tp2,
    tp3: input.tp3,
    stopLoss: input.stopLoss,
    leverage: input.leverage,
    rr: round(geo.headlineRR, 2),
    verified: ctx.verified,
    status: "ACTIVE",
    tpHit: 0,
    currentPrice: round((input.entryLow + input.entryHigh) / 2, 5),
    note: input.note,
    createdAt: now,
    source: "user",
  };
}

export type SignalEventKind = "tp" | "tp_final" | "sl";
export interface SignalEvent {
  signalId: string;
  kind: SignalEventKind;
  level: number;
  signal: Signal;
}

/** Exit price used when a signal resolves (average across the three targets on a full TP hit). */
export function signalExitPrice(s: Signal): number {
  if (s.status === "SL_HIT") return s.stopLoss;
  if (s.status === "TP_HIT") return (s.tp1 + s.tp2 + s.tp3) / 3;
  return s.currentPrice;
}

/** Signal lifecycle: ACTIVE -> (TP1..TP3 progress) -> TP_HIT | SL_HIT. One simulated price step. */
export function advanceSignals(
  signals: Signal[],
  rng: () => number = Math.random,
  stepMultiplier = 3,
): { signals: Signal[]; events: SignalEvent[] } {
  const events: SignalEvent[] = [];
  const next = signals.map((s) => {
    if (s.status !== "ACTIVE") return s;
    const sigma = (symbolDef(s.symbol).tickVolPct / 100) * stepMultiplier;
    const sign = s.direction === "LONG" ? 1 : -1;
    const price = s.currentPrice * (1 + sign * sigma * 0.22 + sigma * gauss(rng));
    const long = s.direction === "LONG";
    const out = { ...s, currentPrice: round(price, price > 1000 ? 2 : price > 10 ? 3 : 5) };

    const slHit = long ? price <= s.stopLoss : price >= s.stopLoss;
    if (slHit) {
      out.status = "SL_HIT";
      out.currentPrice = s.stopLoss;
      events.push({ signalId: s.id, kind: "sl", level: 0, signal: out });
      return out;
    }
    const levels = [s.tp1, s.tp2, s.tp3];
    let hit = s.tpHit;
    levels.forEach((lv, i) => {
      if ((long ? price >= lv : price <= lv) && i + 1 > hit) hit = i + 1;
    });
    if (hit > s.tpHit) {
      out.tpHit = hit;
      if (hit === 3) {
        out.status = "TP_HIT";
        events.push({ signalId: s.id, kind: "tp_final", level: 3, signal: out });
      } else {
        events.push({ signalId: s.id, kind: "tp", level: hit, signal: out });
      }
    }
    return out;
  });
  return { signals: next, events };
}

export function directionSign(d: TradeDirection): 1 | -1 {
  return d === "LONG" ? 1 : -1;
}

/** Position of a price along the SL -> TP3 axis (0..1), for the R:R visual bar. */
export function axisPosition(s: Signal, price: number): number {
  const lo = Math.min(s.stopLoss, s.tp3);
  const hi = Math.max(s.stopLoss, s.tp3);
  return hi === lo ? 0.5 : Math.min(1, Math.max(0, (price - lo) / (hi - lo)));
}

export interface MasterStats {
  copiers: number;
  aumUsd: number;
  profitSharePct: number;
  estMonthlyShareUsd: number;
  publishedCount: number;
  winRatePct: number;
}

/** Simulated subscriber base of the user's Master profile — grows with published signal count. */
export function computeMasterStats(userSignals: Signal[]): MasterStats {
  const published = userSignals.length;
  const resolved = userSignals.filter((s) => s.status !== "ACTIVE");
  const wins = resolved.filter((s) => s.status === "TP_HIT").length;
  const copiers = 84 + published * 6 + wins * 4;
  const aumUsd = copiers * 4_850;
  const profitSharePct = 15;
  const avgMonthlyReturn = 0.042;
  return {
    copiers,
    aumUsd,
    profitSharePct,
    estMonthlyShareUsd: aumUsd * avgMonthlyReturn * (profitSharePct / 100),
    publishedCount: published,
    winRatePct: resolved.length ? (wins / resolved.length) * 100 : 0,
  };
}
