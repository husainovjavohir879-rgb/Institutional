import type {
  BotSummary,
  CloseReason,
  ClosedPosition,
  CopiedPosition,
  CopyBot,
  CopyConfig,
  CopyEvent,
  CopySizing,
  SizingMode,
} from "@/types/copy-trading";
import type { MasterTrader, Trade } from "@/types/trader";
import { marketFeed, symbolDef } from "@/lib/market";
import { calcPositionPnl, clamp, gauss, round, uid } from "@/lib/utils";

export const MAX_OPEN_POSITIONS = 6;
const MIN_MARGIN_USD = 5;
const LIQUIDATION_LOSS = 0.9;

/* ------------------------------------ Sizing --------------------------------- */

export interface SizingInput {
  mode: SizingMode;
  masterMarginPct: number;
  masterEquity: number;
  copyEquity: number;
  fixedMarginUsd: number;
  masterLeverage: number;
  maxLeverage: number;
  availableCash: number;
}

/**
 * Position sizing:
 *  - proportional: copyMargin = masterMargin * (copyEquity / masterEquity)
 *  - fixed:        copyMargin = fixedMarginUsd
 * Leverage is capped to the user's guardrail; margin is capped to free cash.
 */
export function computeCopySize(i: SizingInput): CopySizing {
  const masterMargin = i.masterMarginPct * i.masterEquity;
  let margin: number;
  let ratio: number;
  if (i.mode === "proportional") {
    ratio = i.masterEquity > 0 ? i.copyEquity / i.masterEquity : 0;
    margin = masterMargin * ratio;
  } else {
    margin = i.fixedMarginUsd;
    ratio = masterMargin > 0 ? margin / masterMargin : 0;
  }
  const marginCapped = margin > i.availableCash;
  if (marginCapped) margin = i.availableCash;
  const leverage = Math.max(1, Math.min(i.masterLeverage, i.maxLeverage));
  return {
    marginUsd: round(margin, 2),
    leverage,
    notionalUsd: round(margin * leverage, 2),
    leverageCapped: i.masterLeverage > i.maxLeverage,
    marginCapped,
    ratio,
  };
}

export function masterEquityNow(trader: MasterTrader): number {
  return trader.startEquity + trader.trades.reduce((a, t) => a + t.pnlUsd, 0);
}

/** Preview sizing used inside the copy modal, based on the master's most recent trade. */
export function previewSizing(trader: MasterTrader, cfg: CopyConfig): { trade: Trade; sizing: CopySizing } | null {
  const trade = [...trader.trades].filter((t) => t.marginPct <= 0.2).sort((a, b) => b.closedAt - a.closedAt)[0];
  if (!trade) return null;
  return {
    trade,
    sizing: computeCopySize({
      mode: cfg.sizingMode,
      masterMarginPct: trade.marginPct,
      masterEquity: masterEquityNow(trader),
      copyEquity: cfg.allocation,
      fixedMarginUsd: cfg.fixedMarginUsd,
      masterLeverage: trade.leverage,
      maxLeverage: cfg.maxLeverage,
      availableCash: cfg.allocation,
    }),
  };
}

export function defaultCopyConfig(trader: MasterTrader, wallet: number): CopyConfig {
  const maxLev = Math.max(...trader.trades.map((t) => t.leverage), 1);
  return {
    traderId: trader.id,
    allocation: Math.min(Math.max(100, Math.floor(wallet * 0.2)), Math.max(100, Math.floor(wallet))),
    sizingMode: "proportional",
    fixedMarginUsd: 250,
    maxDrawdownPct: 20,
    maxLeverage: Math.min(maxLev, 5),
    slippagePct: 0.5,
    takeProfitLockPct: null,
  };
}

/* ------------------------------------ Bots ----------------------------------- */

export function createCopyBot(config: CopyConfig, trader: MasterTrader, now = Date.now()): CopyBot {
  return {
    id: uid("copy"),
    traderId: trader.id,
    traderName: trader.name,
    config,
    status: "active",
    createdAt: now,
    startAllocation: config.allocation,
    cash: config.allocation,
    highWaterMark: config.allocation,
    peakEquity: config.allocation,
    feesPaid: 0,
    profitSharePct: trader.profitSharePct,
    ticks: 0,
    skippedTrades: 0,
    positions: [],
    closed: [],
  };
}

export function positionPnl(p: CopiedPosition): number {
  return calcPositionPnl(p.direction, p.entryPrice, p.markPrice, p.marginUsd, p.leverage);
}

export function summarizeBot(bot: CopyBot): BotSummary {
  const floating = bot.positions.reduce((a, p) => a + positionPnl(p), 0);
  const marginUsed = bot.positions.reduce((a, p) => a + p.marginUsd, 0);
  const equity = bot.cash + marginUsed + floating;
  const peak = Math.max(bot.peakEquity, equity);
  return {
    floatingPnl: floating,
    marginUsed,
    equity,
    roiPct: bot.startAllocation > 0 ? ((equity - bot.startAllocation) / bot.startAllocation) * 100 : 0,
    drawdownPct: peak > 0 ? Math.max(0, ((peak - equity) / peak) * 100) : 0,
    equityFloor: peak * (1 - bot.config.maxDrawdownPct / 100),
    accruedFee: Math.max(0, equity - bot.highWaterMark) * (bot.profitSharePct / 100),
    realizedPnl: bot.closed.reduce((a, c) => a + c.pnlUsd, 0),
  };
}

/** Crystallise performance fee on profit above the high-water mark (mutates draft). */
function crystallizeFee(b: CopyBot, events: CopyEvent[]): void {
  const realized = b.cash + b.positions.reduce((a, p) => a + p.marginUsd, 0);
  if (realized > b.highWaterMark) {
    const fee = Math.min((realized - b.highWaterMark) * (b.profitSharePct / 100), Math.max(0, b.cash));
    if (fee > 0.005) {
      b.cash -= fee;
      b.feesPaid += fee;
      b.highWaterMark = realized - fee;
      events.push({ kind: "fee", copyId: b.id, traderName: b.traderName, amount: fee });
    }
  }
}

function closePosition(
  b: CopyBot,
  p: CopiedPosition,
  exitPrice: number,
  reason: CloseReason,
  events: CopyEvent[],
  now: number,
  forcedPnl?: number,
): void {
  const pnl = forcedPnl ?? calcPositionPnl(p.direction, p.entryPrice, exitPrice, p.marginUsd, p.leverage);
  b.cash += p.marginUsd + pnl;
  const rec: ClosedPosition = {
    id: p.id, copyId: b.id, symbol: p.symbol, direction: p.direction, entryPrice: p.entryPrice, exitPrice,
    leverage: p.leverage, marginUsd: p.marginUsd, pnlUsd: pnl, reason, openedAt: p.openedAt, closedAt: now,
  };
  b.closed = [rec, ...b.closed].slice(0, 60);
  events.push({
    kind: reason === "liquidation" ? "liquidation" : "close",
    copyId: b.id, traderName: b.traderName, symbol: p.symbol, amount: pnl, text: reason,
  });
}

function closeAll(b: CopyBot, reason: CloseReason, events: CopyEvent[], now: number): void {
  const open = b.positions;
  b.positions = [];
  for (const p of open) closePosition(b, p, p.markPrice, reason, events, now);
}

export interface TickOptions {
  /** Adverse price shock (%) applied against every open position this tick */
  shockPct?: number;
  now?: number;
}

const SLIPPAGE_SCALE: Record<string, number> = { crypto: 0.16, spot: 0.16, gold: 0.07, forex: 0.03 };

/** One simulated market cycle for a copy-bot. Pure: returns a new bot + emitted events. */
export function tickCopyBot(
  bot: CopyBot,
  trader: MasterTrader,
  rng: () => number = Math.random,
  opts: TickOptions = {},
): { bot: CopyBot; events: CopyEvent[] } {
  if (bot.status !== "active") return { bot, events: [] };
  const now = opts.now ?? Date.now();
  const events: CopyEvent[] = [];
  const b: CopyBot = { ...bot, positions: [], closed: [...bot.closed], ticks: bot.ticks + 1 };
  const shock = opts.shockPct ?? 0;

  /* 1) Move marks, resolve TP / SL / liquidation / discretionary exits */
  for (const p of bot.positions) {
    const def = symbolDef(p.symbol);
    const sign = p.direction === "LONG" ? 1 : -1;
    let change = def.tickVolPct * gauss(rng) + trader.sim.edge * def.tickVolPct * sign;
    if (rng() < trader.sim.tailProb) change -= sign * trader.sim.tailMovePct;
    change -= sign * shock;
    const mark = p.markPrice * (1 + change / 100);
    const moved: CopiedPosition = { ...p, markPrice: mark, ageTicks: p.ageTicks + 1 };
    const pricePct = (sign * (mark - p.entryPrice)) / p.entryPrice * 100;
    const pnl = calcPositionPnl(p.direction, p.entryPrice, mark, p.marginUsd, p.leverage);

    if (pnl <= -p.marginUsd * LIQUIDATION_LOSS) {
      const exit = p.entryPrice * (1 - (sign * LIQUIDATION_LOSS) / p.leverage);
      closePosition(b, moved, exit, "liquidation", events, now, -p.marginUsd * LIQUIDATION_LOSS);
    } else if (pricePct >= p.tpPct) {
      const exit = p.entryPrice * (1 + (sign * p.tpPct) / 100);
      closePosition(b, moved, exit, "tp", events, now);
    } else if (p.slPct !== null && pricePct <= -p.slPct) {
      const exit = p.entryPrice * (1 - (sign * p.slPct) / 100);
      closePosition(b, moved, exit, "sl", events, now);
    } else if (moved.ageTicks >= 2 && rng() < (trader.sim.useStopLoss ? 0.12 : pnl > 0 ? 0.5 : 0)) {
      closePosition(b, moved, mark, "cycle", events, now);
    } else {
      b.positions.push(moved);
    }
  }
  crystallizeFee(b, events);

  /* 2) Mirror new master trades (sizing, leverage cap, slippage tolerance) */
  const templates = trader.trades.filter((t) => t.marginPct <= 0.2);
  const masterEq = masterEquityNow(trader);
  const wanted = rng() < 0.78 ? (rng() < 0.35 ? 2 : 1) : 0;
  for (let n = 0; n < wanted && templates.length; n++) {
    if (b.positions.length >= MAX_OPEN_POSITIONS) break;
    const tpl = templates[Math.floor(rng() * templates.length)];
    const def = symbolDef(tpl.symbol);
    const slip = Math.abs(gauss(rng)) * (SLIPPAGE_SCALE[def.market] ?? 0.1) * (1 + Math.abs(shock) / 4);
    if (slip > b.config.slippagePct) {
      b.skippedTrades += 1;
      events.push({ kind: "slippage_reject", copyId: b.id, traderName: b.traderName, symbol: tpl.symbol, amount: slip });
      continue;
    }
    const equityNow = b.cash + b.positions.reduce((a, p) => a + p.marginUsd, 0);
    const size = computeCopySize({
      mode: b.config.sizingMode,
      masterMarginPct: tpl.marginPct,
      masterEquity: masterEq,
      copyEquity: equityNow,
      fixedMarginUsd: b.config.fixedMarginUsd,
      masterLeverage: tpl.leverage,
      maxLeverage: b.config.maxLeverage,
      availableCash: b.cash,
    });
    if (size.marginUsd < MIN_MARGIN_USD) {
      events.push({ kind: "no_funds", copyId: b.id, traderName: b.traderName, symbol: tpl.symbol });
      break;
    }
    const ref = marketFeed.get(tpl.symbol);
    const entry = tpl.direction === "LONG" ? ref * (1 + slip / 100) : ref * (1 - slip / 100);
    b.cash -= size.marginUsd;
    b.positions.push({
      id: uid("pos"), copyId: b.id, sourceTradeId: tpl.id, symbol: tpl.symbol, market: tpl.market, direction: tpl.direction,
      entryPrice: entry, markPrice: entry, masterLeverage: tpl.leverage, leverage: size.leverage,
      marginUsd: size.marginUsd, notionalUsd: size.notionalUsd, tpPct: tpl.tpPct,
      slPct: trader.sim.useStopLoss ? tpl.slPct : null, openedAt: now, ageTicks: 0, slippagePct: slip,
    });
    events.push({ kind: "open", copyId: b.id, traderName: b.traderName, symbol: tpl.symbol, amount: size.marginUsd, text: tpl.direction });
  }

  /* 3) Risk guardrails: circuit breaker & take-profit lock */
  let s = summarizeBot(b);
  b.peakEquity = Math.max(b.peakEquity, s.equity);
  s = summarizeBot(b);
  if (s.drawdownPct >= b.config.maxDrawdownPct) {
    closeAll(b, "breaker", events, now);
    b.status = "stopped_breaker";
    b.stoppedAt = now;
    b.stopReason = `DD ${s.drawdownPct.toFixed(1)}% ≥ ${b.config.maxDrawdownPct}%`;
    events.push({ kind: "breaker", copyId: b.id, traderName: b.traderName, amount: s.drawdownPct });
  } else if (b.config.takeProfitLockPct !== null && s.roiPct >= b.config.takeProfitLockPct) {
    closeAll(b, "tp_lock", events, now);
    b.status = "tp_locked";
    b.stoppedAt = now;
    b.stopReason = `ROI ${s.roiPct.toFixed(1)}% ≥ ${b.config.takeProfitLockPct}%`;
    events.push({ kind: "tp_lock", copyId: b.id, traderName: b.traderName, amount: s.roiPct });
  }
  crystallizeFee(b, events);
  return { bot: b, events };
}

/** Close every position, crystallise fees and return the payout to the wallet. */
export function settleAndClose(bot: CopyBot, now = Date.now()): { bot: CopyBot; payout: number; events: CopyEvent[] } {
  const events: CopyEvent[] = [];
  const draft: CopyBot = { ...bot, positions: [...bot.positions], closed: [...bot.closed] };
  closeAll(draft, "manual", events, now);
  crystallizeFee(draft, events);
  draft.status = "closed";
  draft.stoppedAt = now;
  const payout = Math.max(0, draft.cash);
  draft.cash = 0;
  return { bot: draft, payout, events };
}

export function statusTone(status: CopyBot["status"]): "good" | "warn" | "bad" | "neutral" {
  switch (status) {
    case "active": return "good";
    case "paused": return "warn";
    case "stopped_breaker": return "bad";
    case "tp_locked": return "good";
    default: return "neutral";
  }
}

export function portfolioTotals(bots: CopyBot[]) {
  const live = bots.filter((b) => b.status !== "closed");
  const sums = live.map(summarizeBot);
  const equity = sums.reduce((a, s) => a + s.equity, 0);
  const floating = sums.reduce((a, s) => a + s.floatingPnl, 0);
  const accruedFee = sums.reduce((a, s) => a + s.accruedFee, 0);
  const invested = live.reduce((a, b) => a + b.startAllocation, 0);
  const fees = bots.reduce((a, b) => a + b.feesPaid, 0);
  return { equity, floating, accruedFee, invested, fees, roiPct: invested > 0 ? ((equity - invested) / invested) * 100 : 0, count: live.length };
}

export function clampDrawdown(n: number): number {
  return clamp(n, 0, 100);
}
