"use client";

import { useMemo, useState } from "react";
import { Cpu, Rocket, Sparkles } from "lucide-react";
import type { AllocationPlan, RiskAppetite } from "@/types/ai";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { Button, Field, NumberInput, Segmented, Toggle } from "@/components/ui/Controls";
import { AllocationDonutSVG } from "@/components/charts/AllocationDonutSVG";
import { AIErrorBox } from "./AIErrorBox";
import { useTranslation } from "@/i18n";
import { useAppState } from "@/context/AppStateContext";
import { SEED_TRADERS, getTraderById } from "@/data/seed-traders";
import { analyzeTrader } from "@/services/analytics.service";
import { defaultCopyConfig } from "@/services/copy-engine.service";
import { heuristicAllocation } from "@/services/offline-ai.service";
import { allocatePayloadTraders } from "@/lib/ai-payload";
import { postAI } from "@/lib/ai-client";
import { fmtUsd } from "@/lib/utils";

const COLORS = ["#34d399", "#38bdf8", "#fbbf24", "#a78bfa", "#fb7185", "#2dd4bf"];

export function AIAllocatorModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, lang } = useTranslation();
  const { wallet, settings, startCopy } = useAppState();
  const [capital, setCapital] = useState<number>(10000);
  const [risk, setRisk] = useState<RiskAppetite>("balanced");
  const [halal, setHalal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<{ data: AllocationPlan; source: "ai" | "offline" } | null>(null);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const [applied, setApplied] = useState(false);

  const items = useMemo(() => SEED_TRADERS.map((trader) => ({ trader, analysis: analyzeTrader(trader) })), []);
  const capOk = Number.isFinite(capital) && capital >= 100 && capital <= wallet;

  const run = async () => {
    setLoading(true);
    setError(null);
    setApplied(false);
    const res = await postAI<AllocationPlan>("/api/ai/allocate", { capital, risk, halalOnly: halal, traders: allocatePayloadTraders(items, lang) }, settings.openaiKey, lang);
    setLoading(false);
    if (res.ok) setPlan({ data: res.data, source: "ai" });
    else setError(res.error);
  };
  const offline = () => {
    setPlan({ data: heuristicAllocation(items, risk, halal, t), source: "offline" });
    setError(null);
    setApplied(false);
  };

  const apply = () => {
    if (!plan) return;
    let n = 0;
    for (const a of plan.data.allocations) {
      const trader = getTraderById(a.traderId);
      const amount = Math.floor((capital * a.percent) / 100);
      if (!trader || amount < 100) continue;
      const cfg = { ...defaultCopyConfig(trader, wallet), allocation: amount };
      if (startCopy(cfg).ok) n++;
    }
    if (n > 0) setApplied(true);
  };

  const slices = plan
    ? [
        ...plan.data.allocations.map((a, i) => ({
          id: a.traderId,
          label: getTraderById(a.traderId)?.name ?? a.traderId,
          value: a.percent,
          color: COLORS[i % COLORS.length],
        })),
        { id: "cash", label: t("alloc.cash"), value: plan.data.cashReservePct, color: "#475569" },
      ].filter((s) => s.value > 0)
    : [];

  return (
    <Modal open={open} onClose={onClose} size="xl" title={t("alloc.title")} subtitle={t("alloc.subtitle")}>
      <div className="grid gap-5 lg:grid-cols-[300px_1fr]">
        <div className="space-y-4">
          <Field label={t("alloc.capital")} hint={t("alloc.capitalHint", { max: fmtUsd(wallet) })} error={!capOk ? t("err.allocationMax") : undefined}>
            <NumberInput value={capital} onChange={setCapital} prefix="$" />
          </Field>
          <Field label={t("alloc.risk")}>
            <Segmented
              value={risk}
              onChange={setRisk}
              options={[
                { id: "conservative", label: t("alloc.risk.conservative") },
                { id: "balanced", label: t("alloc.risk.balanced") },
                { id: "aggressive", label: t("alloc.risk.aggressive") },
              ]}
            />
          </Field>
          <Toggle checked={halal} onChange={setHalal} label={t("alloc.halal")} />
          <Button variant="primary" className="w-full" icon={<Sparkles size={15} />} loading={loading} disabled={!capOk} onClick={run}>
            {t("alloc.generate")}
          </Button>
          <Button variant="ghost" size="sm" className="w-full" icon={<Cpu size={14} />} onClick={offline}>
            {t("alloc.offline")}
          </Button>
          {error && <AIErrorBox code={error.code} message={error.message} onOffline={offline} offlineLabel={t("alloc.offline")} />}
        </div>

        <div className="min-w-0">
          {!plan && !loading && <div className="grid h-full min-h-48 place-items-center rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-slate-500">{t("alloc.empty")}</div>}
          {loading && (
            <div className="grid h-full min-h-48 place-items-center">
              <span className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-400 border-t-transparent" />
            </div>
          )}
          {plan && !loading && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-slate-100">{t("alloc.plan")}</h4>
                <Badge tone={plan.source === "ai" ? "info" : "neutral"}>{plan.source === "ai" ? t("ai.source.ai") : t("ai.source.offline")}</Badge>
              </div>
              <AllocationDonutSVG slices={slices} centerTitle={t("alloc.capital")} centerValue={fmtUsd(capital, { digits: 0, compact: true })} renderValue={(v) => `${v.toFixed(1)}%`} />
              <p className="text-[13px] leading-relaxed text-slate-300">{plan.data.summary}</p>
              <ul className="space-y-2">
                {plan.data.allocations.map((a, i) => (
                  <li key={a.traderId} className="rounded-lg border border-white/[0.07] bg-slate-900/60 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-sm font-medium text-slate-100">
                        <span className="h-2.5 w-2.5 rounded-sm" style={{ background: COLORS[i % COLORS.length] }} />
                        {getTraderById(a.traderId)?.name ?? a.traderId}
                      </span>
                      <span className="font-mono-num text-sm text-emerald-300">
                        {a.percent.toFixed(1)}% · {fmtUsd((capital * a.percent) / 100, { digits: 0 })}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-400">{a.reasoning}</p>
                  </li>
                ))}
              </ul>
              <div className="rounded-lg border border-white/[0.07] bg-slate-950/60 p-3 text-xs text-slate-400">
                <span className="font-semibold text-slate-200">{t("alloc.expectedRisk")}: </span>
                {plan.data.expectedRisk}
              </div>
              {plan.data.warnings.length > 0 && (
                <ul className="space-y-1.5 rounded-lg border border-amber-500/25 bg-amber-500/[0.06] p-3">
                  {plan.data.warnings.map((w, i) => (
                    <li key={i} className="text-xs leading-relaxed text-amber-100/85">⚠ {w}</li>
                  ))}
                </ul>
              )}
              <Button variant="primary" className="w-full" icon={<Rocket size={15} />} disabled={applied || plan.data.allocations.length === 0} onClick={apply}>
                {applied ? t("alloc.applied") : t("alloc.apply")}
              </Button>
              <p className="text-[10px] text-slate-600">{t("ai.disclaimer")}</p>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
