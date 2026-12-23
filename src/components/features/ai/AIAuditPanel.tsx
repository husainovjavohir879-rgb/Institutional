"use client";

import { useState } from "react";
import { AlertOctagon, Bot, CheckCircle2, Cpu, ShieldAlert, Sparkles } from "lucide-react";
import type { MasterTrader, TraderAnalysis } from "@/types/trader";
import type { AuditResult } from "@/types/ai";
import { useTranslation } from "@/i18n";
import { useAppState } from "@/context/AppStateContext";
import { postAI } from "@/lib/ai-client";
import { auditPayload } from "@/lib/ai-payload";
import { heuristicAudit } from "@/services/offline-ai.service";
import { GlassCard } from "@/components/ui/GlassCard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Controls";
import { AIErrorBox } from "./AIErrorBox";
import { cn } from "@/lib/utils";

const VERDICT_STYLE = {
  RECOMMENDED: { tone: "good" as const, ring: "emerald" as const },
  CAUTION: { tone: "warn" as const, ring: "amber" as const },
  AVOID: { tone: "bad" as const, ring: "rose" as const },
};
const GRADE_COLOR = { A: "text-emerald-300", B: "text-emerald-300", C: "text-amber-300", D: "text-orange-400", F: "text-rose-400" };

export function AIAuditPanel({ trader, analysis }: { trader: MasterTrader; analysis: TraderAnalysis }) {
  const { t, lang } = useTranslation();
  const { settings } = useAppState();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ data: AuditResult; source: "ai" | "offline" } | null>(null);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);

  const run = async () => {
    setLoading(true);
    setError(null);
    const res = await postAI<AuditResult>("/api/ai/audit-trader", auditPayload(trader, analysis, lang), settings.openaiKey, lang);
    setLoading(false);
    if (res.ok) setResult({ data: res.data, source: "ai" });
    else setError(res.error);
  };
  const offline = () => {
    setResult({ data: heuristicAudit(trader, analysis, t), source: "offline" });
    setError(null);
  };

  const r = result?.data;
  return (
    <GlassCard glow={r ? VERDICT_STYLE[r.verdict].ring : "sky"} className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Bot size={16} className="text-sky-400" /> {t("ai.audit.title")}
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">{t("ai.audit.subtitle")}</p>
        </div>
        {result && (
          <Badge tone={result.source === "ai" ? "info" : "neutral"} icon={result.source === "ai" ? <Sparkles size={10} /> : <Cpu size={10} />}>
            {result.source === "ai" ? t("ai.source.ai") : t("ai.source.offline")}
          </Badge>
        )}
      </div>

      {!result && !loading && (
        <Button variant="primary" className="w-full" icon={<Sparkles size={15} />} onClick={run}>
          {t("ai.audit.run")}
        </Button>
      )}
      {loading && (
        <div className="flex items-center gap-3 rounded-lg border border-white/[0.07] bg-slate-950/60 p-4 text-xs text-slate-400">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-sky-400 border-t-transparent" />
          {t("ai.audit.running")}
        </div>
      )}
      {error && <AIErrorBox code={error.code} message={error.message} onOffline={offline} offlineLabel={t("ai.audit.offline")} />}

      {r && (
        <div className="space-y-3">
          <div className="flex items-center gap-4">
            <div className={cn("grid h-16 w-16 shrink-0 place-items-center rounded-xl border border-white/10 bg-slate-950 text-3xl font-black", GRADE_COLOR[r.riskGrade])}>{r.riskGrade}</div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-500">{t("ai.audit.verdict")}</div>
              <Badge tone={VERDICT_STYLE[r.verdict].tone} className="mt-1 !px-2.5 !py-1 !text-xs">
                {t(`ai.verdict.${r.verdict}` as never)}
              </Badge>
              <div className="mt-1 text-[11px] text-slate-500">{t("ai.audit.riskGrade")}</div>
            </div>
          </div>
          <p className="text-[13px] leading-relaxed text-slate-300">{r.summary}</p>

          {r.hiddenDangers.length > 0 && (
            <div className="rounded-lg border border-rose-500/25 bg-rose-500/[0.06] p-3">
              <h4 className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                <ShieldAlert size={14} /> {t("ai.audit.dangers")}
              </h4>
              <ul className="space-y-1.5">
                {r.hiddenDangers.map((d, i) => (
                  <li key={i} className="flex gap-2 text-xs leading-relaxed text-rose-100/85">
                    <AlertOctagon size={12} className="mt-0.5 shrink-0 text-rose-400" /> {d}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {r.strengths.length > 0 && (
            <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/[0.06] p-3">
              <h4 className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                <CheckCircle2 size={14} /> {t("ai.audit.strengths")}
              </h4>
              <ul className="space-y-1.5">
                {r.strengths.map((d, i) => (
                  <li key={i} className="flex gap-2 text-xs leading-relaxed text-emerald-100/85">
                    <CheckCircle2 size={12} className="mt-0.5 shrink-0 text-emerald-400" /> {d}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="rounded-lg border border-white/[0.07] bg-slate-950/60 p-3">
            <h4 className="mb-1 text-xs font-semibold text-slate-200">{t("ai.audit.suitability")}</h4>
            <p className="text-xs leading-relaxed text-slate-400">{r.suitabilityAdvice}</p>
          </div>
          <div className="flex gap-2">
            <Button size="xs" variant="ghost" onClick={run} loading={loading}>{t("ai.audit.rerun")}</Button>
            {result?.source === "ai" && <Button size="xs" variant="ghost" onClick={offline}>{t("ai.audit.offline")}</Button>}
          </div>
        </div>
      )}
      <p className="text-[10px] text-slate-600">{t("ai.disclaimer")}</p>
    </GlassCard>
  );
}
