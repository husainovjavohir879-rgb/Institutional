import type { AIErrorCode } from "@/types/ai";
import type { Lang } from "@/types/i18n";

export type AIResult<T> = { ok: true; data: T } | { ok: false; error: { code: AIErrorCode | "NETWORK"; message: string } };

/** Browser helper for the AI routes: forwards the BYOK key via the x-openai-key header. */
export async function postAI<T>(path: string, body: Record<string, unknown>, apiKey: string, lang: Lang): Promise<AIResult<T>> {
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(apiKey ? { "x-openai-key": apiKey } : {}) },
      body: JSON.stringify({ ...body, lang }),
    });
    const json = (await res.json().catch(() => null)) as
      | { ok: true; data: T }
      | { ok: false; error: { code: AIErrorCode; message: string } }
      | null;
    if (!json) return { ok: false, error: { code: "NETWORK", message: "Bad response" } };
    return json;
  } catch {
    return { ok: false, error: { code: "NETWORK", message: "Network error" } };
  }
}
