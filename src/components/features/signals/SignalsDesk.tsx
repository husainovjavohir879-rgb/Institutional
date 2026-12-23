"use client";

import { useMemo, useState } from "react";
import { Activity, Radio, RefreshCcw, Users, Wallet, Percent, ShieldCheck, Send } from "lucide-react";
import type { Signal } from "@/types/signal";
import { GlassCard, SectionTitle } from "@/components/ui/GlassCard";
import { Button, Toggle } from "@/components/ui/Controls";
import { Tabs } from "@/components/ui/Tabs";
import { SignalCard, MirrorSignalModal } from "./SignalCard";
import { PublishSignalForm } from "./PublishSignalForm";
import { ExchangeConnector } from "@/components/features/settings/ExchangeConnector";
import { AISignalVerifier } from "@/components/features/ai/AISignalVerifier";
import { useTranslation } from "@/i18n";
import { useAppState } from "@/context/AppStateContext";
import { fmtPct, fmtUsd } from "@/lib/utils";

type Filter = "all" | "ACTIVE" | "TP_HIT" | "SL_HIT";

export function SignalsDesk() {
  const { t } = useTranslation();
  const { signals, role, advanceSignalSim, masterStats } = useAppState();
  const [filter, setFilter] = useState<Filter>("all");
  const [mineOnly, setMineOnly] = useState(false);
  const [mirror, setMirror] = useState<Signal | null>(null);
  const [verify, setVerify] = useState<Signal | null>(null);

  const list = useMemo(
    () =>
      signals
        .filter((s) => (filter === "all" ? true : s.status === filter))
        .filter((s) => (mineOnly ? s.source === "user" : true))
        .sort((a, b) => b.createdAt - a.createdAt),
    [signals, filter, mineOnly],
  );
  const counts = useMemo(
    () => ({ ACTIVE: signals.filter((s) => s.status === "ACTIVE").length, TP: signals.filter((s) => s.status === "TP_HIT").length, SL: signals.filter((s) => s.status === "SL_HIT").length }),
    [signals],
  );
  const master = role === "master";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-slate-50 md:text-2xl">
          <Radio className="text-emerald-400" size={22} /> {master ? t("signals.masterTitle") : t("signals.title")}
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-400">{master ? t("signals.masterSubtitle") : t("signals.subtitle")}</p>
      </div>

      {master && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { icon: Users, label: t("master.copiers"), value: masterStats.copiers.toLocaleString("en-US"), tone: "text-sky-400" },
              { icon: Wallet, label: t("master.aum"), value: fmtUsd(masterStats.aumUsd, { compact: true, digits: 2 }), tone: "text-emerald-400" },
              { icon: Percent, label: t("master.estShare"), value: fmtUsd(masterStats.estMonthlyShareUsd, { digits: 0 }), tone: "text-amber-400", sub: t("master.estShareSub", { pct: masterStats.profitSharePct }) },
              { icon: Send, label: t("master.published"), value: `${masterStats.publishedCount}`, tone: "text-violet-400", sub: masterStats.publishedCount ? `${t("master.winRate")}: ${fmtPct(masterStats.winRatePct, 0)}` : undefined },
            ].map((k) => (
              <GlassCard key={k.label} className="!p-3.5">
                <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-slate-500"><k.icon size={13} className={k.tone} /> {k.label}</div>
                <div className="font-mono-num mt-1.5 text-xl font-bold text-slate-100">{k.value}</div>
                {k.sub && <div className="mt-0.5 text-[11px] text-slate-500">{k.sub}</div>}
              </GlassCard>
            ))}
          </div>
          <div className="grid gap-5 xl:grid-cols-[420px_1fr]">
            <GlassCard>
              <SectionTitle>{t("exch.title")}</SectionTitle>
              <ExchangeConnector />
            </GlassCard>
            <GlassCard>
              <SectionTitle right={<span className="flex items-center gap-1 text-[11px] text-emerald-400"><ShieldCheck size={12} /> {t("publish.verifiedNote")}</span>}>{t("publish.title")}</SectionTitle>
              <PublishSignalForm />
            </GlassCard>
          </div>
        </>
      )}

      <GlassCard className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Tabs
            value={filter}
            onChange={setFilter}
            items={[
              { id: "all", label: `${t("filter.all")} (${signals.length})` },
              { id: "ACTIVE", label: `${t("signal.status.ACTIVE")} (${counts.ACTIVE})` },
              { id: "TP_HIT", label: `${t("signal.status.TP_HIT")} (${counts.TP})` },
              { id: "SL_HIT", label: `${t("signal.status.SL_HIT")} (${counts.SL})` },
            ]}
          />
          {master && <Toggle checked={mineOnly} onChange={setMineOnly} label={t("signals.mineOnly")} />}
        </div>
        <Button variant="outline" size="sm" icon={<RefreshCcw size={14} />} onClick={advanceSignalSim}>
          <Activity size={13} /> {t("signals.simulate")}
        </Button>
      </GlassCard>

      {list.length === 0 ? (
        <GlassCard className="py-12 text-center text-sm text-slate-500">{t("signals.empty")}</GlassCard>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((s) => (
            <SignalCard key={s.id} signal={s} onMirror={setMirror} onVerify={setVerify} />
          ))}
        </div>
      )}

      {mirror && <MirrorSignalModal signal={mirror} onClose={() => setMirror(null)} />}
      <AISignalVerifier signal={verify} open={!!verify} onClose={() => setVerify(null)} />
    </div>
  );
}
