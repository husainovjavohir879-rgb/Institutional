import type {
  ExchangeAccountSummary,
  ExchangeConnectionResult,
  ExchangeCredentials,
  ExchangeDescriptor,
  ExchangeFill,
  ExchangePosition,
  IExchangeAdapter,
} from "./exchange-adapter.interface";
import { exchangeKeySchema } from "@/lib/validators";
import { hashString, mulberry32 } from "@/lib/utils";
import { marketFeed } from "@/lib/market";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Simulated verified read-only connector.
 * - Credentials must be 16+ chars [A-Za-z0-9_-].
 * - A key ending in "-W" simulates an API key that still has WITHDRAW permission (rejected).
 * - A key ending in "-T" simulates TRADE permission (rejected; read-only is required).
 */
export class MockVerifiedExchangeAdapter implements IExchangeAdapter {
  private seed = 1;
  constructor(
    public readonly id: string = "mock",
    public readonly displayName: string = "Mock Verified Exchange",
  ) {}

  async validateCredentials(creds: ExchangeCredentials): Promise<ExchangeConnectionResult> {
    const started = Date.now();
    await sleep(650);
    const parsed = exchangeKeySchema.safeParse(creds);
    if (!parsed.success) return { ok: false, exchangeId: this.id, error: "INVALID_FORMAT" };
    this.seed = hashString(creds.apiKey);
    const permissions = {
      read: true,
      trade: creds.apiKey.endsWith("-T") || creds.apiKey.endsWith("-W"),
      withdraw: creds.apiKey.endsWith("-W"),
    };
    const latencyMs = Date.now() - started;
    if (permissions.withdraw) return { ok: false, exchangeId: this.id, permissions, error: "WITHDRAW_ENABLED", latencyMs };
    if (permissions.trade) return { ok: false, exchangeId: this.id, permissions, error: "TRADE_ENABLED", latencyMs };
    return {
      ok: true,
      exchangeId: this.id,
      accountId: `${this.id.toUpperCase()}-${(this.seed % 900000) + 100000}`,
      permissions,
      latencyMs,
    };
  }

  async getAccountSummary(): Promise<ExchangeAccountSummary> {
    const rng = mulberry32(this.seed);
    const equity = 18000 + rng() * 60000;
    const upnl = (rng() - 0.4) * equity * 0.03;
    return { equityUsd: equity, availableUsd: equity * 0.62, unrealizedPnlUsd: upnl };
  }

  async getOpenPositions(): Promise<ExchangePosition[]> {
    const rng = mulberry32(this.seed + 7);
    return ["BTC/USDT", "XAU/USD"].map((symbol) => {
      const mark = marketFeed.get(symbol);
      const entry = mark * (1 + (rng() - 0.5) * 0.01);
      const direction = rng() > 0.4 ? "LONG" : "SHORT";
      const leverage = 5 + Math.floor(rng() * 10);
      const size = 1000 + rng() * 4000;
      const move = (mark - entry) / entry;
      return {
        symbol, direction, size, entryPrice: entry, markPrice: mark, leverage,
        unrealizedPnlUsd: size * leverage * (direction === "LONG" ? move : -move),
      };
    });
  }

  async getRecentFills(limit = 10): Promise<ExchangeFill[]> {
    const rng = mulberry32(this.seed + 13);
    return Array.from({ length: limit }, (_, i) => ({
      id: `fill-${i}`,
      symbol: i % 2 ? "BTC/USDT" : "XAU/USD",
      direction: rng() > 0.5 ? "LONG" : "SHORT",
      price: 100 + rng() * 1000,
      size: 100 + rng() * 900,
      pnlUsd: (rng() - 0.35) * 300,
      ts: Date.now() - i * 3_600_000,
    }));
  }
}

export const EXCHANGE_REGISTRY: ExchangeDescriptor[] = [
  { id: "mock", displayName: "Mock Verified Exchange", live: true },
  { id: "binance", displayName: "Binance", live: false },
  { id: "bybit", displayName: "Bybit", live: false },
  { id: "okx", displayName: "OKX", live: false },
  { id: "mt5", displayName: "MetaTrader 5", live: false },
];

/** Factory — swap the body per exchange id when real adapters exist. */
export function createExchangeAdapter(id: string): IExchangeAdapter {
  const d = EXCHANGE_REGISTRY.find((e) => e.id === id) ?? EXCHANGE_REGISTRY[0];
  return new MockVerifiedExchangeAdapter(d.id, d.displayName);
}
