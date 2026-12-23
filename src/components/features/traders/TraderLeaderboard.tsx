"use client";

import { useMemo, useState } from "react";
import { BadgeCheck, LayoutGrid, Rows3, Search, ShieldAlert, Sparkles, Users, Wallet, TrendingUp, Gauge } from "lucide-react";
import type { MasterTrader, TraderFilters } from "@/types/trader";
import type { TranslationKey } from "@/types/i18n";
import { SEED_TRADERS } from "@/data/seed-traders";
import { DEFAULT_FILTERS, filterAndSortTraders, leaderboardSummary } from "@/services/analytics.service";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button, Segmented, Select, Slider, TextInput } from "@/components/ui/Controls";
import { TraderCard } from "./TraderCard";
import { TraderTable } from "./TraderTable";
import { CopyConfigModal } from "./CopyConfigModal";
import { AIAllocatorModal } from "@/components/features/ai/AIAllocatorModal";
import { useTranslation } from "@/i18n";
import { fmtPct, fmtUsd, fmtCompact } from "@/lib/utils";

export function TraderLeaderboard() {
  const { t } = useTranslation();
  const [filters, setFilters] = useState<TraderFilters>(DEFAULT_FILTERS);
  const [view, setView] = useState<"cards" | "table">("cards");
  const [copyTarget, setCopyTarget] = useState<MasterTrader | null>(null);
  const [allocOpen, setAllocOpen] = useState(false);

  const summary = useMemo(() => leaderboardSummary(SEED_TRADERS), []);
  const list = useMemo(() => filterAndSortTraders(SEED_TRADERS, filters), [filters]);
  const set = (p: Partial<TraderFilters>) => setFilters((f) => ({ ...f, ...p }));

  const kpis = [
    { icon: Users, label: t("kpi.traders"), value: `${summary.count}`, sub: t("kpi.followers", { n: fmtCompact(summary.totalFollowers) }), tone: "text-sky-400" },
    { icon: Wallet, label: t("kpi.aum"), value: fmtUsd(summary.totalAum, { compact: true, digits: 1 }), sub: t("kpi.aumSub"), tone: "text-emerald-400" },
    { icon: Gauge, label: t("kpi.avgTrust"), value: summary.avgTrust.toFixed(0), sub: t("kpi.avgTrustSub"), tone: "text-amber-400" },
    { icon: TrendingUp, label: t("kpi.avgRoi"), value: fmtPct(summary.avgRoi, 1, true), sub: t("kpi.avgRoiSub"), tone: "text-emerald-400" },
    { icon: ShieldAlert, label: t("kpi.flagged"), value: `${summary.flagged}`, sub: t("kpi.flaggedSub"), tone: "text-rose-400" },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-slate-50 md:text-2xl">
            <BadgeCheck className="text-emerald-400" size={22} /> {t("home.title")}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">{t("home.subtitle")}</p>
        </div>
        <Button variant="outline" icon={<Sparkles size={15} />} onClick={() => setAllocOpen(true)}>
          {t("home.aiAllocator")}
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {kpis.map((k) => (
          <GlassCard key={k.label} className="!p-3.5">
            <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-slate-500">
              <k.icon size={13} className={k.tone} /> {k.label}
            </div>
            <div className="font-mono-num mt-1.5 text-xl font-bold text-slate-100">{k.value}</div>
            <div className="mt-0.5 truncate text-[11px] text-slate-500">{k.sub}</div>
          </GlassCard>
        ))}
      </div>

      <GlassCard className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[200px] flex-1">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <TextInput value={filters.search} onChange={(e) => set({ search: e.target.value })} placeholder={t("filter.search")} className="pl-9" />
          </div>
          <Segmented
            value={filters.market}
            onChange={(v) => set({ market: v })}
            options={[
              { id: "all", label: t("filter.all") },
              { id: "crypto", label: t("market.crypto") },
              { id: "forex", label: t("market.forex") },
              { id: "gold", label: t("market.gold") },
              { id: "spot", label: t("market.spot") },
            ]}
          />
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <label className="block w-40">
            <span className="mb-1 block text-[11px] text-slate-400">{t("filter.risk")}</span>
            <Select value={filters.risk} onChange={(e) => set({ risk: e.target.value as TraderFilters["risk"] })}>
              <option value="all">{t("filter.all")}</option>
              {(["low", "medium", "high", "extreme"] as const).map((r) => (
                <option key={r} value={r}>{t(`risk.${r}` as TranslationKey)}</option>
              ))}
            </Select>
          </label>
          <label className="block w-52">
            <span className="mb-2 flex justify-between text-[11px] text-slate-400">
              <span>{t("filter.minTrust")}</span>
              <span className="font-mono-num text-emerald-300">{filters.minTrust}+</span>
            </span>
            <Slider value={filters.minTrust} min={0} max={95} step={5} onChange={(n) => set({ minTrust: n })} />
          </label>
          <label className="block w-44">
            <span className="mb-1 block text-[11px] text-slate-400">{t("filter.sort")}</span>
            <Select value={filters.sort} onChange={(e) => set({ sort: e.target.value as TraderFilters["sort"] })}>
              {(["trust", "roi", "sharpe", "mdd", "winRate", "followers", "aum"] as const).map((s) => (
                <option key={s} value={s}>{t(`sort.${s}` as TranslationKey)}</option>
              ))}
            </Select>
          </label>
          <div className="ml-auto flex items-center gap-2">
            <span className="text-xs text-slate-500">{t("filter.results", { n: list.length })}</span>
            <Segmented
              value={view}
              onChange={setView}
              options={[
                { id: "cards", label: <LayoutGrid size={14} /> },
                { id: "table", label: <Rows3 size={14} /> },
              ]}
            />
          </div>
        </div>
      </GlassCard>

      {list.length === 0 ? (
        <GlassCard className="py-14 text-center">
          <p className="text-sm text-slate-400">{t("filter.empty")}</p>
          <Button className="mt-3" size="sm" onClick={() => setFilters(DEFAULT_FILTERS)}>{t("filter.reset")}</Button>
        </GlassCard>
      ) : view === "cards" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((tr) => (
            <TraderCard key={tr.id} trader={tr} onCopy={setCopyTarget} />
          ))}
        </div>
      ) : (
        <TraderTable traders={list} onCopy={setCopyTarget} />
      )}

      <CopyConfigModal trader={copyTarget} open={!!copyTarget} onClose={() => setCopyTarget(null)} />
      <AIAllocatorModal open={allocOpen} onClose={() => setAllocOpen(false)} />
    </div>
  );
}
