import { z } from "zod";
import { AIError, errorResponse, resolveApiKey, testOpenAIKey } from "@/services/ai.service";
import { langSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ lang: langSchema });

/** Validates the key supplied via x-openai-key (or the env fallback) with a cheap models call. */
export async function POST(req: Request) {
  const body = bodySchema.safeParse(await req.json().catch(() => ({})));
  const lang = body.success ? body.data.lang : "en";
  const resolved = resolveApiKey(req);
  if (!resolved) return errorResponse("AI_KEY_MISSING", 401, lang);
  try {
    await testOpenAIKey(resolved.key);
    return Response.json({ ok: true, keySource: resolved.source });
  } catch (e) {
    if (e instanceof AIError) return errorResponse(e.code, e.status, lang);
    return errorResponse("AI_UPSTREAM", 502, lang);
  }
}
