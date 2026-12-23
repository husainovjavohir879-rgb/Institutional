"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Activity, Banknote, Coins, PieChart as PieIcon, Sparkles, TrendingUp, Wallet } from "lucide-react";
import { GlassCard, SectionTitle } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Controls";
import { AllocationDonutSVG } from "@/components/charts/AllocationDonutSVG";
import { ActiveCopyCard } from "./ActiveCopyCard";
import { OpenPositionsTable, ClosedHistory } from "./OpenPositionsTable";
import { SimulationToolbar } from "./SimulationToolbar";
import { AIAllocatorModal } from "@/components/features/ai/AIAllocatorModal";
import { portfolioTotals, summarizeBot } from "@/services/copy-engine.service";
import { useTranslation } from "@/i18n";
import { useAppState, useWalletTotals } from "@/context/AppStateContext";
import { cn, fmtDateTime, fmtPct, fmtUsd, pnlColor } from "@/lib/utils";

const COLORS = ["#34d399", "#38bdf8", "#fbbf24", "#a78bfa", "#fb7185", "#2dd4bf", "#f472b6", "#a3e635"];

export function PortfolioView() {
  const { t } = useTranslation();
  const { copies, activity } = useAppState();
  const wt = useWalletTotals();
  const [allocOpen, setAllocOpen] = useState(false);

  const live = useMemo(() => copies.filter((c) => c.status !== "closed"), [copies]);
  const archived = useMemo(() => copies.filter((c) => c.status === "closed"), [copies]);
  const totals = useMemo(() => portfolioTotals(copies), [copies]);

  const slices = useMemo(
    () => [
      { id: "cash", label: t("alloc.cash"), value: wt.wallet, color: "#475569" },
      ...live.map((b, i) => ({ id: b.id, label: b.traderName, value: summarizeBot(b).equity, color: COLORS[i % COLORS.length] })),
      ...(wt.mirroredValue > 0 ? [{ id: "mir", label: t("table.signal"), value: wt.mirroredValue, color: "#818cf8" }] : []),
    ],
    [live, wt, t],
  );

  const kpis = [
    { icon: Wallet, label: t("portfolio.totalEquity"), value: fmtUsd(wt.total), tone: "text-emerald-400", cls: "text-slate-50" },
    { icon: Banknote, label: t("portfolio.freeCash"), value: fmtUsd(wt.wallet), tone: "text-sky-400", cls: "text-slate-100" },
    { icon: TrendingUp, label: t("portfolio.copyRoi"), value: fmtPct(totals.roiPct, 2, true), tone: "text-amber-400", cls: pnlColor(totals.roiPct) },
    { icon: Activity, label: t("portfolio.floating"), value: fmtUsd(totals.floating, { sign: true }), tone: "text-violet-400", cls: pnlColor(totals.floating) },
    { icon: Coins, label: t("portfolio.feesTitle"), value: fmtUsd(totals.fees + totals.accruedFee), tone: "text-rose-400", cls: "text-slate-100", sub: `${t("portfolio.feesPaid")} ${fmtUsd(totals.fees)} · ${t("portfolio.accruedFee")} ${fmtUsd(totals.accruedFee)}` },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-slate-50 md:text-2xl">
            <PieIcon className="text-emerald-400" size={22} /> {t("portfolio.title")}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">{t("portfolio.subtitle")}</p>
        </div>
        <Button variant="outline" icon={<Sparkles size={15} />} onClick={() => setAllocOpen(true)}>{t("home.aiAllocator")}</Button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {kpis.map((k) => (
          <GlassCard key={k.label} className="!p-3.5">
            <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-slate-500"><k.icon size={13} className={k.tone} /> {k.label}</div>
            <div className={cn("font-mono-num mt-1.5 text-xl font-bold", k.cls)} suppressHydrationWarning>{k.value}</div>
            {k.sub && <div className="mt-0.5 truncate text-[10px] text-slate-500">{k.sub}</div>}
          </GlassCard>
        ))}
      </div>

      <SimulationToolbar />

      {live.length === 0 ? (
        <GlassCard className="flex flex-col items-center gap-3 py-12 text-center">
          <PieIcon size={30} className="text-slate-600" />
          <p className="max-w-md text-sm text-slate-400">{t("portfolio.empty")}</p>
          <div className="flex gap-2">
            <Link href="/" className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">{t("portfolio.browse")}</Link>
            <Button variant="outline" icon={<Sparkles size={14} />} onClick={() => setAllocOpen(true)}>{t("home.aiAllocator")}</Button>
          </div>
        </GlassCard>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {live.map((b) => <ActiveCopyCard key={b.id} bot={b} />)}
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-5">
          <OpenPositionsTable copies={live} />
          <ClosedHistory copies={copies} />
        </div>
        <div className="min-w-0 space-y-5">
          <GlassCard>
            <SectionTitle>{t("portfolio.allocation")}</SectionTitle>
            <AllocationDonutSVG slices={slices} size={170} centerTitle={t("portfolio.totalEquity")} centerValue={fmtUsd(wt.total, { compact: true, digits: 1 })} renderValue={(v) => fmtUsd(v, { digits: 0 })} />
          </GlassCard>
          <GlassCard>
            <SectionTitle>{t("portfolio.activity")}</SectionTitle>
            {activity.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-500">{t("portfolio.noActivity")}</p>
            ) : (
              <ul className="max-h-[380px] space-y-1.5 overflow-y-auto pr-1">
                {activity.map((a) => (
                  <li key={a.id} className="flex gap-2 text-[11.5px] leading-snug">
                    <span className={cn("mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full", a.tone === "good" ? "bg-emerald-400" : a.tone === "bad" ? "bg-rose-400" : a.tone === "warn" ? "bg-amber-400" : "bg-sky-400")} />
                    <span className="text-slate-300">{a.text}</span>
                    <span className="ml-auto shrink-0 text-slate-600" suppressHydrationWarning>{fmtDateTime(a.ts).slice(7, 12)}</span>
                  </li>
                ))}
              </ul>
            )}
          </GlassCard>
        </div>
      </div>

      {archived.length > 0 && (
        <p className="text-center text-[11px] text-slate-600">{t("portfolio.archived", { n: archived.length })} · {t("portfolio.feesPaid")}: {fmtUsd(archived.reduce((a, b) => a + b.feesPaid, 0))}</p>
      )}
      {allocOpen && <AIAllocatorModal open onClose={() => setAllocOpen(false)} />}
    </div>
  );
}
