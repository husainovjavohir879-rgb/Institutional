import { runAIRoute, buildAuditPrompt } from "@/services/ai.service";
import { auditRequestSchema, auditResultSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  return runAIRoute(req, {
    bodySchema: auditRequestSchema,
    resultSchema: auditResultSchema,
    build: buildAuditPrompt,
  });
}
