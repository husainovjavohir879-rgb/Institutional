import type { ZodType } from "zod";
import type { AIErrorCode } from "@/types/ai";
import type { Lang } from "@/types/i18n";
import { langSchema, type AllocateRequest, type AuditRequest, type VerifySignalRequest } from "@/lib/validators";

/* Server-side only: OpenAI client with BYOK (x-openai-key header) + OPENAI_API_KEY env fallback. */

const OPENAI_URL = "https://api.openai.com/v1";
const DEFAULT_MODEL = "gpt-4o-mini";

export class AIError extends Error {
  constructor(
    public readonly code: AIErrorCode,
    public readonly status: number,
    public readonly details?: unknown,
  ) {
    super(code);
  }
}

const MESSAGES: Record<AIErrorCode, Record<Lang, string>> = {
  AI_KEY_MISSING: {
    uz: "OpenAI API kaliti topilmadi. Sozlamalarda o'z kalitingizni kiriting yoki serverda OPENAI_API_KEY ni sozlang.",
    en: "No OpenAI API key found. Add your own key in Settings or configure OPENAI_API_KEY on the server.",
    ru: "Ключ OpenAI API не найден. Добавьте свой ключ в настройках или задайте OPENAI_API_KEY на сервере.",
  },
  AI_KEY_INVALID: {
    uz: "OpenAI API kaliti yaroqsiz yoki rad etildi.",
    en: "The OpenAI API key is invalid or was rejected.",
    ru: "Ключ OpenAI API недействителен или отклонён.",
  },
  AI_RATE_LIMIT: {
    uz: "OpenAI limiti oshdi yoki kvota tugadi. Birozdan so'ng urinib ko'ring.",
    en: "OpenAI rate limit or quota exceeded. Please retry shortly.",
    ru: "Превышен лимит или квота OpenAI. Повторите попытку позже.",
  },
  AI_UPSTREAM: {
    uz: "OpenAI xizmati vaqtincha ishlamayapti yoki javob bermadi.",
    en: "The OpenAI service is unavailable or timed out.",
    ru: "Сервис OpenAI недоступен или не ответил вовремя.",
  },
  AI_BAD_RESPONSE: {
    uz: "AI kutilmagan formatdagi javob qaytardi. Qayta urinib ko'ring.",
    en: "The AI returned an unexpected response format. Please retry.",
    ru: "ИИ вернул ответ в неожиданном формате. Повторите попытку.",
  },
  VALIDATION: {
    uz: "So'rov ma'lumotlari noto'g'ri.",
    en: "Invalid request payload.",
    ru: "Некорректные данные запроса.",
  },
};

export function aiErrorMessage(code: AIErrorCode, lang: Lang): string {
  return MESSAGES[code][lang];
}

export function errorResponse(code: AIErrorCode, status: number, lang: Lang, details?: unknown): Response {
  return Response.json({ ok: false, error: { code, message: aiErrorMessage(code, lang), details } }, { status });
}

export function resolveApiKey(req: Request): { key: string; source: "header" | "env" } | null {
  const header = req.headers.get("x-openai-key")?.trim();
  if (header) return { key: header, source: "header" };
  const env = process.env.OPENAI_API_KEY?.trim();
  if (env) return { key: env, source: "env" };
  return null;
}

async function fetchWithTimeout(url: string, init: RequestInit, ms: number): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } catch {
    throw new AIError("AI_UPSTREAM", 504);
  } finally {
    clearTimeout(timer);
  }
}

function mapUpstreamStatus(status: number): AIError {
  if (status === 401 || status === 403) return new AIError("AI_KEY_INVALID", 401);
  if (status === 429) return new AIError("AI_RATE_LIMIT", 429);
  return new AIError("AI_UPSTREAM", 502);
}

export async function testOpenAIKey(apiKey: string): Promise<void> {
  const res = await fetchWithTimeout(`${OPENAI_URL}/models`, { headers: { Authorization: `Bearer ${apiKey}` } }, 15_000);
  if (!res.ok) throw mapUpstreamStatus(res.status);
}

export async function callOpenAIJson<T>(opts: {
  apiKey: string;
  system: string;
  user: string;
  schema: ZodType<T>;
  temperature?: number;
}): Promise<T> {
  const res = await fetchWithTimeout(
    `${OPENAI_URL}/chat/completions`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${opts.apiKey}` },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || DEFAULT_MODEL,
        temperature: opts.temperature ?? 0.2,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: opts.system },
          { role: "user", content: opts.user },
        ],
      }),
    },
    55_000,
  );
  if (!res.ok) throw mapUpstreamStatus(res.status);
  const payload = (await res.json().catch(() => null)) as { choices?: { message?: { content?: string } }[] } | null;
  const content = payload?.choices?.[0]?.message?.content;
  if (!content) throw new AIError("AI_BAD_RESPONSE", 502);
  let json: unknown;
  try {
    json = JSON.parse(content);
  } catch {
    throw new AIError("AI_BAD_RESPONSE", 502);
  }
  const parsed = opts.schema.safeParse(json);
  if (!parsed.success) throw new AIError("AI_BAD_RESPONSE", 502, parsed.error.issues.slice(0, 3));
  return parsed.data;
}

const LANG_NAME: Record<Lang, string> = { uz: "Uzbek (Latin script)", en: "English", ru: "Russian" };

function baseSystem(lang: Lang, role: string): string {
  return [
    `You are ${role} for LocalCopy Pro, a verified copy-trading platform.`,
    `Write ALL free-text values in ${LANG_NAME[lang]}. Keep enum values (verdict, riskGrade, status, traderId) exactly as specified in English/ASCII.`,
    "Respond with a single valid JSON object only — no markdown, no commentary.",
    "Base every statement strictly on the data provided. Never invent trades, numbers, or performance. Be direct, concise and protective of the user's capital.",
    "This is educational analysis, not financial advice.",
  ].join("\n");
}

/* ------------------------------- Prompt builders ----------------------------- */

export function buildAuditPrompt(body: AuditRequest) {
  const system = `${baseSystem(body.lang, "a forensic quantitative risk analyst performing due diligence on a master trader")}
Check specifically for: Martingale / grid-averaging (position size escalating after losses), win-rate illusions (very high win rate with avg loss >> avg win), over-leverage, absent stop-losses, deep floating drawdown (maxAdverse excursion) hidden behind small realised drawdown, small sample size, and concentration.
Verdict rules: AVOID if Martingale/tail-risk/critical flags are present or trust score < 40; CAUTION if trust score 40-69 or any warn flags matter; RECOMMENDED only if trust score >= 70 with no critical flags.
riskGrade: A (very low risk) .. F (dangerous).
Return JSON exactly: {"verdict":"RECOMMENDED|CAUTION|AVOID","riskGrade":"A|B|C|D|F","hiddenDangers":[string],"strengths":[string],"suitabilityAdvice":string,"summary":string}
hiddenDangers: 0-6 concrete items citing numbers. strengths: 0-5 items. suitabilityAdvice: who (if anyone) this trader suits and recommended guardrails (max drawdown stop, leverage cap, allocation size). summary: 2-3 sentences.`;
  const user = JSON.stringify({ trader: body.trader, last_trades: body.trades });
  return { system, user };
}

export function buildAllocatePrompt(body: AllocateRequest) {
  const system = `${baseSystem(body.lang, "a portfolio construction analyst for copy-trading")}
Build a diversified allocation across the provided master traders for the user's capital and risk appetite.
Rules: use ONLY the provided trader ids; percentages are portfolio weights in percent; sum(percent) + cashReservePct MUST equal 100.
conservative: cash reserve 15-30%, max 35% per trader, never allocate to traders with riskLevel "extreme" or any "critical" flag, prefer low drawdown.
balanced: cash reserve 5-15%, max 40% per trader, avoid "extreme" risk traders entirely, mix styles.
aggressive: cash reserve 0-10%, may use higher-volatility traders, but still NEVER allocate to traders flagged MARTINGALE or TAIL_RISK; mention why.
If halalOnly is true, allocate only to traders with halal=true (spot-only, no leverage); put the rest in cash reserve and warn if the selection is too narrow.
Return JSON exactly: {"allocations":[{"traderId":string,"percent":number,"reasoning":string}],"cashReservePct":number,"expectedRisk":string,"warnings":[string],"summary":string}
Mention explicitly in warnings or reasoning any trader you excluded for hidden risk (e.g. Martingale).`;
  const user = JSON.stringify({
    capital_usd: body.capital,
    risk_appetite: body.risk,
    halalOnly: body.halalOnly,
    traders: body.traders,
  });
  return { system, user };
}

export function buildVerifyPrompt(body: VerifySignalRequest) {
  const system = `${baseSystem(body.lang, "a risk manager reviewing a trading signal before capital is committed")}
Evaluate Risk/Reward geometry (R:R at each take-profit, stop distance vs asset volatility, leverage vs stop distance and liquidation risk, entry zone vs current price chasing, TP ladder spacing, provider trust).
Return JSON exactly: {"verdict":"GOOD|ACCEPTABLE|POOR","score":0-100,"checklist":[{"item":string,"status":"pass|warn|fail","comment":string}],"summary":string}
Provide 5-8 checklist items. A signal with R:R to TP2 below 1, a stop-loss absurdly far from entry relative to the targets, invalid geometry, or leverage that makes liquidation closer than the stop must be POOR.`;
  const user = JSON.stringify({ signal: body.signal, geometry: body.geometry, provider_trust_score: body.traderTrust });
  return { system, user };
}

/* ---------------------------- Shared route runner ---------------------------- */

export async function runAIRoute<B extends { lang: Lang }, R>(
  req: Request,
  cfg: {
    bodySchema: ZodType<B>;
    resultSchema: ZodType<R>;
    build: (body: B) => { system: string; user: string };
    post?: (result: R, body: B) => R;
  },
): Promise<Response> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return errorResponse("VALIDATION", 400, "en");
  }
  const langPeek = langSchema.safeParse((raw as { lang?: unknown } | null)?.lang);
  const lang: Lang = langPeek.success ? langPeek.data : "en";
  const parsed = cfg.bodySchema.safeParse(raw);
  if (!parsed.success) return errorResponse("VALIDATION", 400, lang, parsed.error.issues.slice(0, 5));

  const resolved = resolveApiKey(req);
  if (!resolved) return errorResponse("AI_KEY_MISSING", 401, lang);

  try {
    const { system, user } = cfg.build(parsed.data);
    let data = (await callOpenAIJson({ apiKey: resolved.key, system, user, schema: cfg.resultSchema })) as R;
    if (cfg.post) data = cfg.post(data, parsed.data);
    return Response.json({ ok: true, data, source: "openai", keySource: resolved.source });
  } catch (e) {
    if (e instanceof AIError) return errorResponse(e.code, e.status, lang, e.details);
    return errorResponse("AI_UPSTREAM", 502, lang);
  }
}
