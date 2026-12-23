export type AIErrorCode =
  | "AI_KEY_MISSING"
  | "AI_KEY_INVALID"
  | "AI_RATE_LIMIT"
  | "AI_UPSTREAM"
  | "AI_BAD_RESPONSE"
  | "VALIDATION";

export interface ApiErrorBody {
  ok: false;
  error: { code: AIErrorCode; message: string; details?: unknown };
}

export type AuditVerdict = "RECOMMENDED" | "CAUTION" | "AVOID";
export type RiskGrade = "A" | "B" | "C" | "D" | "F";

export interface AuditResult {
  verdict: AuditVerdict;
  riskGrade: RiskGrade;
  hiddenDangers: string[];
  strengths: string[];
  suitabilityAdvice: string;
  summary: string;
}

export type RiskAppetite = "conservative" | "balanced" | "aggressive";

export interface AllocationItem {
  traderId: string;
  percent: number;
  reasoning: string;
}

export interface AllocationPlan {
  allocations: AllocationItem[];
  cashReservePct: number;
  expectedRisk: string;
  warnings: string[];
  summary: string;
}

export type CheckStatus = "pass" | "warn" | "fail";

export interface SignalVerification {
  verdict: "GOOD" | "ACCEPTABLE" | "POOR";
  score: number;
  checklist: { item: string; status: CheckStatus; comment: string }[];
  summary: string;
}

export type ApiSuccess<T> = { ok: true; data: T; source: "openai" };
