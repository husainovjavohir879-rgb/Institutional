import { runAIRoute, buildAllocatePrompt } from "@/services/ai.service";
import { allocateRequestSchema, allocationPlanSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  return runAIRoute(req, {
    bodySchema: allocateRequestSchema,
    resultSchema: allocationPlanSchema,
    build: buildAllocatePrompt,
    // Defensive post-processing: valid ids only, halal filter, weights normalised to 100%.
    post: (plan, body) => {
      const allowed = new Map(body.traders.map((t) => [t.id, t]));
      let items = plan.allocations.filter((a) => {
        const t = allowed.get(a.traderId);
        return t && a.percent > 0 && (!body.halalOnly || t.halal);
      });
      const sum = items.reduce((a, b) => a + b.percent, 0);
      const target = 100 - Math.min(100, Math.max(0, plan.cashReservePct));
      if (sum > 0 && Math.abs(sum - target) > 0.5) {
        items = items.map((i) => ({ ...i, percent: Math.round((i.percent / sum) * target * 10) / 10 }));
      }
      const used = items.reduce((a, b) => a + b.percent, 0);
      return { ...plan, allocations: items, cashReservePct: Math.round((100 - used) * 10) / 10 };
    },
  });
}
