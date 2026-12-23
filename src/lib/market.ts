import type { Market } from "@/types/trader";

export interface SymbolDef {
  symbol: string;
  base: number;
  market: Market;
  /** Per-simulation-tick volatility in % */
  tickVolPct: number;
  /** Per-second display volatility in % for the ticker */
  liveVolPct: number;
}

export const SYMBOLS: Record<string, SymbolDef> = {
  "BTC/USDT": { symbol: "BTC/USDT", base: 67250, market: "crypto", tickVolPct: 0.9, liveVolPct: 0.03 },
  "ETH/USDT": { symbol: "ETH/USDT", base: 3480, market: "crypto", tickVolPct: 1.1, liveVolPct: 0.035 },
  "SOL/USDT": { symbol: "SOL/USDT", base: 168.4, market: "crypto", tickVolPct: 1.6, liveVolPct: 0.05 },
  "BNB/USDT": { symbol: "BNB/USDT", base: 592.3, market: "crypto", tickVolPct: 1.0, liveVolPct: 0.03 },
  "XAU/USD": { symbol: "XAU/USD", base: 2385.5, market: "gold", tickVolPct: 0.4, liveVolPct: 0.015 },
  "EUR/USD": { symbol: "EUR/USD", base: 1.084, market: "forex", tickVolPct: 0.15, liveVolPct: 0.006 },
  "GBP/USD": { symbol: "GBP/USD", base: 1.271, market: "forex", tickVolPct: 0.18, liveVolPct: 0.007 },
  "USD/JPY": { symbol: "USD/JPY", base: 155.4, market: "forex", tickVolPct: 0.2, liveVolPct: 0.008 },
};

export function symbolDef(symbol: string): SymbolDef {
  return SYMBOLS[symbol] ?? { symbol, base: 100, market: "crypto", tickVolPct: 1, liveVolPct: 0.03 };
}

export const TICKER_SYMBOLS = ["BTC/USDT", "XAU/USD", "EUR/USD", "ETH/USDT", "SOL/USDT", "USD/JPY"] as const;

type Listener = (prices: Record<string, number>) => void;

/** Client-side mock market feed shared by the ticker and the copy engine for entry prices. */
class MarketFeed {
  private prices: Record<string, number> = Object.fromEntries(Object.values(SYMBOLS).map((s) => [s.symbol, s.base]));
  private open: Record<string, number> = { ...this.prices };
  private listeners = new Set<Listener>();
  private timer: ReturnType<typeof setInterval> | null = null;

  get(symbol: string): number {
    return this.prices[symbol] ?? symbolDef(symbol).base;
  }
  snapshot(): Record<string, number> {
    return { ...this.prices };
  }
  openPrice(symbol: string): number {
    return this.open[symbol] ?? symbolDef(symbol).base;
  }
  step(): void {
    for (const def of Object.values(SYMBOLS)) {
      const z = (Math.random() + Math.random() + Math.random() - 1.5) * 1.6;
      const next = this.prices[def.symbol] * (1 + (z * def.liveVolPct) / 100);
      // gentle mean reversion toward base so prices never wander off
      this.prices[def.symbol] = next + (def.base - next) * 0.002;
    }
    const snap = this.snapshot();
    this.listeners.forEach((l) => l(snap));
  }
  subscribe(l: Listener): () => void {
    this.listeners.add(l);
    if (!this.timer) this.timer = setInterval(() => this.step(), 1500);
    return () => {
      this.listeners.delete(l);
      if (this.listeners.size === 0 && this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    };
  }
}

export const marketFeed = new MarketFeed();
