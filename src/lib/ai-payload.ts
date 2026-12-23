import type { MasterTrader, TraderAnalysis } from "@/types/trader";
import type { Lang } from "@/types/i18n";

export function auditPayload(trader: MasterTrader, a: TraderAnalysis, lang: Lang) {
  const last = [...trader.trades].sort((x, y) => y.closedAt - x.closedAt).slice(0, 15);
  return {
    trader: {
      id: trader.id,
      name: trader.name,
      strategy: trader.strategy[lang],
      markets: trader.markets,
      spotOnly: trader.spotOnly,
      profitSharePct: trader.profitSharePct,
      metrics: a.metrics,
      flags: a.flags,
    },
    trades: last.map((t) => ({
      symbol: t.symbol,
      direction: t.direction,
      leverage: t.leverage,
      marginUsd: t.marginUsd,
      pnlUsd: t.pnlUsd,
      pnlPct: t.pnlPct,
      maePct: t.maePct,
      slPct: t.slPct,
      openedAt: t.openedAt,
    })),
  };
}

export function allocatePayloadTraders(items: { trader: MasterTrader; analysis: TraderAnalysis }[], lang: Lang) {
  return items.map(({ trader, analysis }) => ({
    id: trader.id,
    name: trader.name,
    strategy: trader.strategy[lang],
    markets: trader.markets,
    spotOnly: trader.spotOnly,
    halal: trader.halal,
    profitSharePct: trader.profitSharePct,
    metrics: analysis.metrics,
    flags: analysis.flags,
  }));
}
