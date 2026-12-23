import { z } from "zod";
import type { TranslationKey } from "@/types/i18n";

const k = (key: TranslationKey): string => key;

export const langSchema = z.enum(["uz", "en", "ru"]);
export const marketSchema = z.enum(["crypto", "forex", "gold", "spot"]);
export const directionSchema = z.enum(["LONG", "SHORT"]);

/* ----------------------------- Copy configuration ---------------------------- */

export function createCopyConfigSchema(availableUsd: number) {
  return z
    .object({
      traderId: z.string().min(1),
      allocation: z
        .number({ error: k("err.number") })
        .min(100, { message: k("err.allocationMin") })
        .max(Math.max(availableUsd, 100), { message: k("err.allocationMax") }),
      sizingMode: z.enum(["proportional", "fixed"]),
      fixedMarginUsd: z.number({ error: k("err.number") }).min(0),
      maxDrawdownPct: z
        .number({ error: k("err.number") })
        .min(3, { message: k("err.drawdownRange") })
        .max(60, { message: k("err.drawdownRange") }),
      maxLeverage: z
        .number({ error: k("err.number") })
        .min(1, { message: k("err.leverageRange") })
        .max(125, { message: k("err.leverageRange") }),
      slippagePct: z
        .number({ error: k("err.number") })
        .min(0.05, { message: k("err.slippageRange") })
        .max(5, { message: k("err.slippageRange") }),
      takeProfitLockPct: z
        .number({ error: k("err.number") })
        .min(5, { message: k("err.tpLockRange") })
        .max(500, { message: k("err.tpLockRange") })
        .nullable(),
    })
    .superRefine((val, ctx) => {
      if (val.sizingMode === "fixed") {
        if (val.fixedMarginUsd < 10) {
          ctx.addIssue({ code: "custom", path: ["fixedMarginUsd"], message: k("err.fixedMarginMin") });
        } else if (val.fixedMarginUsd > val.allocation) {
          ctx.addIssue({ code: "custom", path: ["fixedMarginUsd"], message: k("err.fixedMarginMax") });
        }
      }
    });
}

/* ------------------------------- Signal publishing --------------------------- */

export const publishSignalSchema = z
  .object({
    symbol: z.string().min(1, { message: k("err.symbolRequired") }),
    direction: directionSchema,
    entryLow: z.number({ error: k("err.number") }).positive({ message: k("err.number") }),
    entryHigh: z.number({ error: k("err.number") }).positive({ message: k("err.number") }),
    tp1: z.number({ error: k("err.number") }).positive({ message: k("err.number") }),
    tp2: z.number({ error: k("err.number") }).positive({ message: k("err.number") }),
    tp3: z.number({ error: k("err.number") }).positive({ message: k("err.number") }),
    stopLoss: z.number({ error: k("err.number") }).positive({ message: k("err.number") }),
    leverage: z.number({ error: k("err.number") }).min(1).max(125),
    note: z.string().max(280).optional(),
  })
  .superRefine((s, ctx) => {
    if (s.entryLow > s.entryHigh) {
      ctx.addIssue({ code: "custom", path: ["entryLow"], message: k("err.entryZone") });
      return;
    }
    if (s.direction === "LONG") {
      if (!(s.stopLoss < s.entryLow)) ctx.addIssue({ code: "custom", path: ["stopLoss"], message: k("err.slLong") });
      if (!(s.tp1 > s.entryHigh && s.tp2 > s.tp1 && s.tp3 > s.tp2))
        ctx.addIssue({ code: "custom", path: ["tp1"], message: k("err.tpLong") });
    } else {
      if (!(s.stopLoss > s.entryHigh)) ctx.addIssue({ code: "custom", path: ["stopLoss"], message: k("err.slShort") });
      if (!(s.tp1 < s.entryLow && s.tp2 < s.tp1 && s.tp3 < s.tp2))
        ctx.addIssue({ code: "custom", path: ["tp1"], message: k("err.tpShort") });
    }
  });

/* ---------------------------------- Exchange keys ---------------------------- */

export const exchangeKeySchema = z.object({
  apiKey: z.string().regex(/^[A-Za-z0-9_-]{16,}$/, { message: k("err.apiKeyFormat") }),
  apiSecret: z.string().regex(/^[A-Za-z0-9_-]{16,}$/, { message: k("err.apiSecretFormat") }),
});

export const openAIKeySchema = z.string().regex(/^sk-[A-Za-z0-9_-]{20,}$/);

/* --------------------------------- AI request bodies ------------------------- */

const metricsSchema = z.object({
  netRoiPct: z.number(),
  totalPnl: z.number(),
  winRatePct: z.number(),
  profitFactor: z.number(),
  maxDrawdownPct: z.number(),
  worstFloatingDdPct: z.number(),
  sharpe: z.number(),
  avgRR: z.number(),
  tradeCount: z.number(),
  avgLeverage: z.number(),
  maxLeverage: z.number(),
  positiveDaysPct: z.number(),
  martingaleStreak: z.number(),
  trustScore: z.number(),
  riskLevel: z.enum(["low", "medium", "high", "extreme"]),
  avgWinUsd: z.number(),
  avgLossUsd: z.number(),
});

const flagSchema = z.object({
  code: z.string(),
  severity: z.enum(["ok", "info", "warn", "critical"]),
  detail: z.string().optional(),
});

export const auditRequestSchema = z.object({
  lang: langSchema,
  trader: z.object({
    id: z.string(),
    name: z.string(),
    strategy: z.string(),
    markets: z.array(marketSchema),
    spotOnly: z.boolean(),
    profitSharePct: z.number(),
    metrics: metricsSchema,
    flags: z.array(flagSchema),
  }),
  trades: z
    .array(
      z.object({
        symbol: z.string(),
        direction: directionSchema,
        leverage: z.number(),
        marginUsd: z.number(),
        pnlUsd: z.number(),
        pnlPct: z.number(),
        maePct: z.number(),
        slPct: z.number().nullable(),
        openedAt: z.number(),
      }),
    )
    .max(30),
});

export const allocateRequestSchema = z.object({
  lang: langSchema,
  capital: z.number().min(100).max(10_000_000),
  risk: z.enum(["conservative", "balanced", "aggressive"]),
  halalOnly: z.boolean(),
  traders: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        strategy: z.string(),
        markets: z.array(marketSchema),
        spotOnly: z.boolean(),
        halal: z.boolean(),
        profitSharePct: z.number(),
        metrics: metricsSchema,
        flags: z.array(flagSchema),
      }),
    )
    .min(1)
    .max(20),
});

export const verifySignalRequestSchema = z.object({
  lang: langSchema,
  signal: z.object({
    symbol: z.string(),
    market: marketSchema,
    direction: directionSchema,
    entryLow: z.number(),
    entryHigh: z.number(),
    tp1: z.number(),
    tp2: z.number(),
    tp3: z.number(),
    stopLoss: z.number(),
    leverage: z.number(),
    currentPrice: z.number(),
    traderName: z.string(),
    verified: z.boolean(),
  }),
  geometry: z.object({
    riskPct: z.number(),
    rewardPct: z.array(z.number()).length(3),
    rr: z.array(z.number()).length(3),
    headlineRR: z.number(),
    issues: z.array(z.string()),
  }),
  traderTrust: z.number().nullable(),
});

/* --------------------------------- AI response bodies ------------------------ */

export const auditResultSchema = z.object({
  verdict: z.enum(["RECOMMENDED", "CAUTION", "AVOID"]),
  riskGrade: z.enum(["A", "B", "C", "D", "F"]),
  hiddenDangers: z.array(z.string()).max(10),
  strengths: z.array(z.string()).max(10),
  suitabilityAdvice: z.string(),
  summary: z.string(),
});

export const allocationPlanSchema = z.object({
  allocations: z.array(z.object({ traderId: z.string(), percent: z.number().min(0).max(100), reasoning: z.string() })),
  cashReservePct: z.number().min(0).max(100),
  expectedRisk: z.string(),
  warnings: z.array(z.string()).max(10),
  summary: z.string(),
});

export const signalVerificationSchema = z.object({
  verdict: z.enum(["GOOD", "ACCEPTABLE", "POOR"]),
  score: z.number().min(0).max(100),
  checklist: z
    .array(z.object({ item: z.string(), status: z.enum(["pass", "warn", "fail"]), comment: z.string() }))
    .min(1)
    .max(12),
  summary: z.string(),
});

export type AuditRequest = z.infer<typeof auditRequestSchema>;
export type AllocateRequest = z.infer<typeof allocateRequestSchema>;
export type VerifySignalRequest = z.infer<typeof verifySignalRequestSchema>;
