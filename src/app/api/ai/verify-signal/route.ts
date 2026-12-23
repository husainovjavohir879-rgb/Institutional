import { runAIRoute, buildVerifyPrompt } from "@/services/ai.service";
import { signalVerificationSchema, verifySignalRequestSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  return runAIRoute(req, {
    bodySchema: verifySignalRequestSchema,
    resultSchema: signalVerificationSchema,
    build: buildVerifyPrompt,
    post: (r) => ({ ...r, score: Math.round(r.score) }),
  });
}
