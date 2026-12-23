import type { MasterTrader, Market, Trade, SimProfile } from "@/types/trader";
import type { Signal } from "@/types/signal";
import type { LocalizedText } from "@/types/i18n";
import { SYMBOLS } from "@/lib/market";
import { mulberry32, round } from "@/lib/utils";
import { computeSignalGeometry } from "@/services/signal.service";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Fixed anchor so seeded history is deterministic on server & client */
export const SEED_END = Date.UTC(2026, 4, 14, 18, 0, 0);
export const SEED_START = SEED_END - 30 * DAY;

interface MartingaleCfg {
  startIndex: number;
  /** Margin (% of equity) per escalation step */
  marginPcts: number[];
  /** Realised loss (% of equity) per step */
  lossPcts: number[];
}

interface GenCfg {
  n: number;
  winRate: number;
  avgWin: number;
  avgLoss: number;
  marginPct: [number, number];
  leverages: number[];
  symbols: string[];
  shortProb: number;
  rr: [number, number];
  holdHours: [number, number];
  slPctRange: [number, number];
  useSl: boolean;
  maeMode: "tight" | "martingale";
  martingale?: MartingaleCfg;
  /** Forced consecutive losing run (realistic clustering of losses) */
  streak?: { at: number; len: number };
}

function generateTrades(id: string, seed: number, cfg: GenCfg, startEquity: number): Trade[] {
  const rng = mulberry32(seed);
  const between = (a: number, b: number) => a + (b - a) * rng();
  const pick = <T,>(xs: T[]) => xs[Math.floor(rng() * xs.length)];

  const lossCount = cfg.martingale ? cfg.martingale.lossPcts.length : Math.round(cfg.n * (1 - cfg.winRate));
  const lossSet = new Set<number>();
  if (cfg.martingale) {
    cfg.martingale.lossPcts.forEach((_, k) => lossSet.add(cfg.martingale!.startIndex + k));
  } else {
    if (cfg.streak) for (let k = 0; k < cfg.streak.len; k++) lossSet.add(cfg.streak.at + k);
    while (lossSet.size < lossCount) lossSet.add(Math.floor(rng() * cfg.n));
  }

  const raw: Trade[] = [];
  let equity = startEquity;
  for (let i = 0; i < cfg.n; i++) {
    const slot = SEED_START + ((i + 0.1 + 0.8 * rng()) / cfg.n) * (30 * DAY - 14 * HOUR);
    const hold = between(cfg.holdHours[0], cfg.holdHours[1]) * HOUR;
    const openedAt = Math.round(slot);
    const closedAt = Math.min(Math.round(slot + hold), SEED_END - HOUR);
    const symbol = pick(cfg.symbols);
    const def = SYMBOLS[symbol];
    const market: Market = def.market;
    const direction = rng() < cfg.shortProb ? "SHORT" : "LONG";
    const isLoss = lossSet.has(i);

    let leverage = pick(cfg.leverages);
    let marginPct = between(cfg.marginPct[0], cfg.marginPct[1]);
    let pnlPctEquity: number;
    let mae: number;
    if (cfg.martingale && isLoss) {
      const k = i - cfg.martingale.startIndex;
      marginPct = cfg.martingale.marginPcts[k];
      pnlPctEquity = -cfg.martingale.lossPcts[k] * between(0.95, 1.05);
      mae = Math.abs(pnlPctEquity) * between(1.05, 1.25);
      leverage = 10;
    } else if (isLoss) {
      pnlPctEquity = -cfg.avgLoss * between(0.55, 1.45);
      mae = Math.abs(pnlPctEquity) * between(1, 1.1);
    } else {
      pnlPctEquity = cfg.avgWin * between(0.55, 1.45);
      if (cfg.maeMode === "martingale") {
        mae = rng() < 0.12 ? between(20, 46) : between(3, 14);
      } else {
        mae = Math.abs(cfg.avgLoss) * between(0.05, 0.6);
      }
    }

    const marginUsd = equity * (marginPct / 100);
    const pnlUsd = equity * (pnlPctEquity / 100);
    const pnlPct = (pnlUsd / marginUsd) * 100;
    equity += pnlUsd;

    const entry = def.base * (1 + (rng() - 0.5) * 0.05);
    const move = pnlPct / leverage / 100;
    const exit = entry * (1 + (direction === "LONG" ? move : -move));
    const slPct = cfg.useSl ? between(cfg.slPctRange[0], cfg.slPctRange[1]) : null;
    const plannedRR = cfg.useSl ? between(cfg.rr[0], cfg.rr[1]) : 0.12;
    const tpPct = slPct ? slPct * plannedRR : between(1.2, 2);

    raw.push({
      id: `${id}-${String(i + 1).padStart(3, "0")}`,
      symbol,
      market,
      direction,
      leverage,
      entryPrice: round(entry, entry > 1000 ? 2 : entry > 10 ? 3 : 5),
      exitPrice: round(exit, entry > 1000 ? 2 : entry > 10 ? 3 : 5),
      marginUsd: round(marginUsd, 2),
      marginPct: round(marginPct / 100, 4),
      pnlUsd: round(pnlUsd, 2),
      pnlPct: round(pnlPct, 2),
      equityAfter: 0,
      openedAt,
      closedAt,
      plannedRR: round(plannedRR, 2),
      tpPct: round(tpPct, 3),
      slPct: slPct === null ? null : round(slPct, 3),
      maePct: round(mae, 2),
    });
  }
  // Re-sequence equity by close time
  raw.sort((a, b) => a.closedAt - b.closedAt);
  let eq = startEquity;
  for (const t of raw) {
    eq += t.pnlUsd;
    t.equityAfter = round(eq, 2);
  }
  return raw;
}

const T = (uz: string, en: string, ru: string): LocalizedText => ({ uz, en, ru });

interface TraderDef {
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
  followers: number;
  aumUsd: number;
  profitSharePct: number;
  tags: string[];
  sim: SimProfile;
  seed: number;
  gen: GenCfg;
}

const DEFS: TraderDef[] = [
  {
    id: "nomad-macro",
    name: "Nomad Macro Desk",
    handle: "@nomad_macro",
    initials: "NM",
    accent: "#38bdf8",
    strategy: T("Konservativ makro sving", "Conservative Macro Swing", "Консервативный макро-свинг"),
    bio: T(
      "Markaziy bank siyosati va foiz stavkalari farqiga asoslangan 2–4 kunlik sving savdolari. Past leverij, qat'iy stop-loss.",
      "2–4 day swing trades built on central-bank divergence and rate differentials. Low leverage, strict stop-losses, steady compounding.",
      "Свинг-сделки на 2–4 дня на основе расхождения политики ЦБ и разницы ставок. Низкое плечо, строгие стоп-лоссы, ровный рост.",
    ),
    markets: ["forex", "crypto"],
    spotOnly: false,
    halal: false,
    followers: 1284,
    aumUsd: 2_840_000,
    profitSharePct: 10,
    tags: ["macro", "swing", "low-risk", "forex"],
    sim: { edge: 0.12, tailProb: 0.004, tailMovePct: 1.2, useStopLoss: true },
    seed: 1101,
    gen: {
      n: 28, winRate: 0.64, avgWin: 1.15, avgLoss: 0.6, marginPct: [8, 14], leverages: [2, 3, 3, 5],
      symbols: ["EUR/USD", "GBP/USD", "USD/JPY", "BTC/USDT"], shortProb: 0.45, rr: [1.8, 2.6], holdHours: [20, 70],
      slPctRange: [0.5, 1.1], useSl: true, maeMode: "tight", streak: { at: 14, len: 4 },
    },
  },
  {
    id: "volt-scalper",
    name: "Volt Scalper X",
    handle: "@volt_x",
    initials: "VS",
    accent: "#f59e0b",
    strategy: T("Kripto momentum skalper", "Crypto Momentum Scalper", "Крипто-скальпер на импульсе"),
    bio: T(
      "Kuniga 6–8 ta savdo: BTC/ETH/SOL perpetual'larda hajm portlashlarini skalp qiladi. Yuqori chastota, yuqori Sharpe.",
      "6–8 trades a day scalping volume breakouts on BTC/ETH/SOL perpetuals. High frequency, high Sharpe, tight risk per trade.",
      "6–8 сделок в день: скальпинг пробоев объёма на бессрочных BTC/ETH/SOL. Высокая частота, высокий Sharpe, жёсткий риск на сделку.",
    ),
    markets: ["crypto"],
    spotOnly: false,
    halal: false,
    followers: 3912,
    aumUsd: 6_100_000,
    profitSharePct: 20,
    tags: ["scalping", "momentum", "perps", "crypto"],
    sim: { edge: 0.1, tailProb: 0.01, tailMovePct: 3, useStopLoss: true },
    seed: 2202,
    gen: {
      n: 210, winRate: 0.63, avgWin: 0.36, avgLoss: 0.28, marginPct: [4, 8], leverages: [10, 15, 20, 25],
      symbols: ["BTC/USDT", "ETH/USDT", "SOL/USDT"], shortProb: 0.42, rr: [1.1, 1.6], holdHours: [0.1, 1.8],
      slPctRange: [0.25, 0.5], useSl: true, maeMode: "tight", streak: { at: 100, len: 9 },
    },
  },
  {
    id: "aurum-sniper",
    name: "Aurum Sniper",
    handle: "@aurum_xau",
    initials: "AS",
    accent: "#fbbf24",
    strategy: T("Oltin (XAU/USD) snayperi", "Gold (XAU/USD) Sniper", "Снайпер по золоту (XAU/USD)"),
    bio: T(
      "Faqat XAU/USD. Likvidlik yig'ilgan zonalarda kam, lekin yuqori R:R savdolar. G'alaba foizi o'rtacha, ammo foyda koeffitsienti yuqori.",
      "XAU/USD only. Few, high-conviction entries at liquidity sweeps with 1:3 reward-to-risk. Moderate win rate, strong expectancy.",
      "Только XAU/USD. Редкие уверенные входы на снятии ликвидности с R:R около 1:3. Умеренный винрейт, сильное матожидание.",
    ),
    markets: ["gold"],
    spotOnly: false,
    halal: false,
    followers: 2205,
    aumUsd: 3_400_000,
    profitSharePct: 15,
    tags: ["gold", "xauusd", "high-rr", "sniper"],
    sim: { edge: 0.1, tailProb: 0.01, tailMovePct: 1.6, useStopLoss: true },
    seed: 3303,
    gen: {
      n: 34, winRate: 0.47, avgWin: 2.5, avgLoss: 0.85, marginPct: [6, 10], leverages: [10, 15, 20],
      symbols: ["XAU/USD"], shortProb: 0.4, rr: [2.5, 3.5], holdHours: [4, 30],
      slPctRange: [0.25, 0.45], useSl: true, maeMode: "tight",
    },
  },
  {
    id: "amanah-spot",
    name: "Amanah Spot Fund",
    handle: "@amanah_spot",
    initials: "AF",
    accent: "#34d399",
    strategy: T("Halol spot akkumulyator", "Halal Spot Accumulator", "Халяль спот-аккумулятор"),
    bio: T(
      "Faqat spot, leverijsiz, short yo'q, foizsiz (riba yo'q). Likvid kripto aktivlarni bosqichma-bosqich yig'adi.",
      "Spot only — zero leverage, no shorting, no interest-bearing instruments. Accumulates liquid crypto in scaled entries. Shariah-friendly structure.",
      "Только спот: без плеча, без шортов, без процентных инструментов. Поэтапное накопление ликвидных криптоактивов. Структура, совместимая с шариатом.",
    ),
    markets: ["spot", "crypto"],
    spotOnly: true,
    halal: true,
    followers: 1876,
    aumUsd: 1_900_000,
    profitSharePct: 10,
    tags: ["halal", "spot", "no-leverage", "accumulation"],
    sim: { edge: 0.08, tailProb: 0.004, tailMovePct: 4, useStopLoss: true },
    seed: 4404,
    gen: {
      n: 40, winRate: 0.68, avgWin: 0.8, avgLoss: 0.5, marginPct: [10, 20], leverages: [1],
      symbols: ["BTC/USDT", "ETH/USDT", "SOL/USDT", "BNB/USDT"], shortProb: 0, rr: [1.4, 2.2], holdHours: [12, 60],
      slPctRange: [2, 4], useSl: true, maeMode: "tight", streak: { at: 20, len: 5 },
    },
  },
  {
    id: "blaze-recovery",
    name: "Blaze Recovery Pro",
    handle: "@blaze_pro",
    initials: "BR",
    accent: "#f43f5e",
    strategy: T("«Martingale tuzog'i» treyderi", "The “Martingale Trap” Trader", "Трейдер «ловушка Мартингейла»"),
    bio: T(
      "«94% g'alaba foizi — deyarli hech qachon yutqazmaydi!» Zararli savdoni ikki baravar hajm bilan 'qaytaradi'. Stop-loss ishlatilmaydi.",
      "“94% win rate — we almost never lose!” Recovers every losing position by doubling the next order size. No stop-loss is ever used.",
      "«94% винрейт — мы почти не проигрываем!» Каждую убыточную позицию «отыгрывает» удвоением следующего объёма. Стоп-лосс не используется.",
    ),
    markets: ["crypto", "gold"],
    spotOnly: false,
    halal: false,
    followers: 5240,
    aumUsd: 9_800_000,
    profitSharePct: 25,
    tags: ["martingale", "high-winrate", "recovery"],
    sim: { edge: 0.3, tailProb: 0.1, tailMovePct: 7, useStopLoss: false },
    seed: 5505,
    gen: {
      n: 100, winRate: 0.94, avgWin: 0.5, avgLoss: 4.5, marginPct: [2.5, 3.5], leverages: [10],
      symbols: ["BTC/USDT", "ETH/USDT", "XAU/USD"], shortProb: 0.4, rr: [0.1, 0.15], holdHours: [1, 14],
      slPctRange: [1, 2], useSl: false, maeMode: "martingale",
      martingale: {
        startIndex: 87,
        marginPcts: [3, 6, 12, 24, 36, 50],
        lossPcts: [0.9, 1.8, 3.2, 5, 7, 9],
      },
    },
  },
  {
    id: "quantum-grid",
    name: "Quantum Grid Lab",
    handle: "@qgrid_lab",
    initials: "QG",
    accent: "#a78bfa",
    strategy: T("Tizimli algo-grid", "Systematic Algo Grid", "Систематическая алго-сетка"),
    bio: T(
      "Diapazonda ishlovchi avtomatlashtirilgan setka algoritmi: yuzlab mikro-foydalar, past leverij, doimiy kunlik daromad.",
      "Fully automated range-grid engine harvesting hundreds of micro-profits with low leverage. Smooth, consistent daily equity growth.",
      "Полностью автоматизированная сеточная система: сотни микро-прибылей при низком плече. Плавный и стабильный рост капитала.",
    ),
    markets: ["crypto", "forex"],
    spotOnly: false,
    halal: false,
    followers: 1530,
    aumUsd: 2_200_000,
    profitSharePct: 12,
    tags: ["algo", "grid", "market-neutral", "consistent"],
    sim: { edge: 0.12, tailProb: 0.003, tailMovePct: 2, useStopLoss: true },
    seed: 6606,
    gen: {
      n: 260, winRate: 0.79, avgWin: 0.13, avgLoss: 0.19, marginPct: [2, 4], leverages: [3, 4, 5],
      symbols: ["BTC/USDT", "ETH/USDT", "EUR/USD", "USD/JPY", "BNB/USDT"], shortProb: 0.5, rr: [0.6, 0.9], holdHours: [0.5, 4],
      slPctRange: [0.5, 0.9], useSl: true, maeMode: "tight", streak: { at: 130, len: 12 },
    },
  },
];

const START_EQUITY = 10_000;

function build(def: TraderDef): MasterTrader {
  return {
    id: def.id,
    name: def.name,
    handle: def.handle,
    initials: def.initials,
    accent: def.accent,
    strategy: def.strategy,
    bio: def.bio,
    markets: def.markets,
    spotOnly: def.spotOnly,
    halal: def.halal,
    apiVerified: true,
    startEquity: START_EQUITY,
    followers: def.followers,
    aumUsd: def.aumUsd,
    profitSharePct: def.profitSharePct,
    tags: def.tags,
    sim: def.sim,
    periodStart: SEED_START,
    periodEnd: SEED_END,
    trades: generateTrades(def.id, def.seed, def.gen, START_EQUITY),
  };
}

export const SEED_TRADERS: MasterTrader[] = DEFS.map(build);

export function getTraderById(id: string): MasterTrader | undefined {
  return SEED_TRADERS.find((t) => t.id === id);
}

/* --------------------------------- Seed signals ------------------------------ */

interface SeedSig {
  traderId: string;
  symbol: string;
  direction: "LONG" | "SHORT";
  entry: [number, number];
  tps: [number, number, number];
  sl: number;
  lev: number;
  status: Signal["status"];
  tpHit: number;
  price: number;
  hoursAgo: number;
  note: LocalizedText;
}

const SEED_SIGS: SeedSig[] = [
  {
    traderId: "volt-scalper", symbol: "BTC/USDT", direction: "LONG", entry: [66900, 67100], tps: [67600, 68200, 69000], sl: 66400,
    lev: 15, status: "ACTIVE", tpHit: 0, price: 67250, hoursAgo: 2,
    note: T("Hajm portlashi, 15m tuzilma yuqoriga siljidi.", "Volume breakout, 15m structure shifted bullish.", "Пробой объёма, структура 15м сменилась на бычью."),
  },
  {
    traderId: "aurum-sniper", symbol: "XAU/USD", direction: "LONG", entry: [2378, 2384], tps: [2398, 2412, 2440], sl: 2362,
    lev: 15, status: "ACTIVE", tpHit: 1, price: 2400.5, hoursAgo: 7,
    note: T("Likvidlik olib tashlandi, London sessiyasi.", "Liquidity sweep below Asian low, London session reversal.", "Снятие ликвидности под азиатским минимумом, разворот в Лондоне."),
  },
  {
    traderId: "nomad-macro", symbol: "EUR/USD", direction: "SHORT", entry: [1.085, 1.0865], tps: [1.081, 1.077, 1.07], sl: 1.0905,
    lev: 3, status: "ACTIVE", tpHit: 0, price: 1.0852, hoursAgo: 15,
    note: T("ECB–Fed stavkalar farqi kengaymoqda.", "Widening ECB–Fed rate differential.", "Расширяется разрыв ставок ЕЦБ и ФРС."),
  },
  {
    traderId: "amanah-spot", symbol: "ETH/USDT", direction: "LONG", entry: [3440, 3470], tps: [3560, 3680, 3850], sl: 3360,
    lev: 1, status: "ACTIVE", tpHit: 0, price: 3478, hoursAgo: 26,
    note: T("Spot akkumulyatsiya, leverijsiz.", "Spot accumulation tranche, no leverage.", "Транш спотового накопления, без плеча."),
  },
  {
    traderId: "blaze-recovery", symbol: "BTC/USDT", direction: "LONG", entry: [67000, 67300], tps: [67450, 67600, 67800], sl: 60000,
    lev: 10, status: "ACTIVE", tpHit: 0, price: 67180, hoursAgo: 5,
    note: T("Maqsad yaqin, himoya uzoqda — 'kafolatlangan' qaytarish.", "Tiny target, distant protection — “guaranteed” recovery.", "Цель близко, защита далеко — «гарантированный» возврат."),
  },
  {
    traderId: "quantum-grid", symbol: "USD/JPY", direction: "LONG", entry: [155.2, 155.45], tps: [155.7, 155.95, 156.3], sl: 154.8,
    lev: 5, status: "ACTIVE", tpHit: 0, price: 155.4, hoursAgo: 11,
    note: T("Setka pastki chegarasidan bounce.", "Bounce from lower grid boundary.", "Отскок от нижней границы сетки."),
  },
  {
    traderId: "volt-scalper", symbol: "SOL/USDT", direction: "SHORT", entry: [170, 171], tps: [168.4, 166.8, 164], sl: 173.2,
    lev: 20, status: "SL_HIT", tpHit: 0, price: 173.2, hoursAgo: 38,
    note: T("Qarshilikdan rad etish — stop ishladi.", "Rejection at resistance — stopped out.", "Отбой от сопротивления — сработал стоп."),
  },
  {
    traderId: "aurum-sniper", symbol: "XAU/USD", direction: "SHORT", entry: [2410, 2414], tps: [2398, 2385, 2360], sl: 2425,
    lev: 15, status: "TP_HIT", tpHit: 3, price: 2360, hoursAgo: 60,
    note: T("Barcha 3 maqsad bajarildi.", "All three targets reached.", "Все три цели достигнуты."),
  },
];

export function buildSeedSignals(): Signal[] {
  return SEED_SIGS.map((s, i) => {
    const trader = getTraderById(s.traderId)!;
    const [low, high] = s.entry;
    const geo = computeSignalGeometry({
      direction: s.direction, entryLow: low, entryHigh: high, tp1: s.tps[0], tp2: s.tps[1], tp3: s.tps[2], stopLoss: s.sl,
    });
    return {
      id: `sig-seed-${i + 1}`,
      traderId: s.traderId,
      traderName: trader.name,
      symbol: s.symbol,
      market: SYMBOLS[s.symbol].market,
      direction: s.direction,
      entryLow: low,
      entryHigh: high,
      tp1: s.tps[0],
      tp2: s.tps[1],
      tp3: s.tps[2],
      stopLoss: s.sl,
      leverage: s.lev,
      rr: round(geo.headlineRR, 2),
      verified: true,
      status: s.status,
      tpHit: s.tpHit,
      currentPrice: s.price,
      note: s.note.en,
      createdAt: SEED_END - s.hoursAgo * HOUR,
      source: "seed" as const,
    };
  });
}

export function seedSignalNote(signalId: string, lang: "uz" | "en" | "ru"): string | undefined {
  const idx = Number(signalId.replace("sig-seed-", "")) - 1;
  return SEED_SIGS[idx]?.note[lang];
}
