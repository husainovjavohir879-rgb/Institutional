"use client";

import Link from "next/link";
import { OctagonAlert, Pause, Play, ShieldCheck, Trophy, Wallet } from "lucide-react";
import type { CopyBot } from "@/types/copy-trading";
import type { TranslationKey } from "@/types/i18n";
import { GlassCard } from "@/components/ui/GlassCard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Controls";
import { Progress } from "@/components/ui/Progress";
import { Tooltip } from "@/components/ui/Tooltip";
import { TraderAvatar } from "@/components/features/traders/TrustGauge";
import { getTraderById } from "@/data/seed-traders";
import { statusTone, summarizeBot } from "@/services/copy-engine.service";
import { useTranslation } from "@/i18n";
import { useAppState } from "@/context/AppStateContext";
import { cn, fmtDateTime, fmtPct, fmtUsd, pnlColor } from "@/lib/utils";

export function ActiveCopyCard({ bot }: { bot: CopyBot }) {
  const { t } = useTranslation();
  const { pauseCopy, resumeCopy, closeCopy } = useAppState();
  const trader = getTraderById(bot.traderId);
  const s = summarizeBot(bot);
  const limit = bot.config.maxDrawdownPct;
  const ratio = (s.drawdownPct / limit) * 100;
  const tone = bot.status === "stopped_breaker" ? "bad" : ratio >= 75 ? "bad" : ratio >= 45 ? "warn" : "good";
  const live = bot.status === "active" || bot.status === "paused";

  const stats: [string, string, string][] = [
    [t("portfolio.equity"), fmtUsd(s.equity), "text-slate-100"],
    [t("portfolio.roi"), fmtPct(s.roiPct, 2, true), pnlColor(s.roiPct)],
    [t("portfolio.floating"), fmtUsd(s.floatingPnl, { sign: true }), pnlColor(s.floatingPnl)],
    [t("portfolio.realized"), fmtUsd(s.realizedPnl, { sign: true }), pnlColor(s.realizedPnl)],
  ];

  return (
    <GlassCard glow={bot.status === "stopped_breaker" ? "rose" : bot.status === "tp_locked" ? "emerald" : "none"} className="space-y-3.5">
      <div className="flex items-start gap-3">
        {trader && <TraderAvatar initials={trader.initials} accent={trader.accent} size={38} />}
        <div className="min-w-0 flex-1">
          <Link href={`/traders/${bot.traderId}`} className="block truncate text-sm font-semibold text-slate-100 hover:text-emerald-300">{bot.traderName}</Link>
          <div className="text-[11px] text-slate-500">{t("portfolio.since")} {fmtDateTime(bot.createdAt)} · {t("portfolio.alloc")} {fmtUsd(bot.startAllocation, { digits: 0 })}</div>
        </div>
        <Badge tone={statusTone(bot.status)} icon={bot.status === "stopped_breaker" ? <OctagonAlert size={10} /> : bot.status === "tp_locked" ? <Trophy size={10} /> : undefined}>
          {t(`status.${bot.status}` as TranslationKey)}
        </Badge>
      </div>

      <div className="flex flex-wrap gap-1">
        <Badge tone="neutral">{t(`copy.sizing.${bot.config.sizingMode}` as TranslationKey)}</Badge>
        <Badge tone="warn">≤{bot.config.maxLeverage}x</Badge>
        <Badge tone="info">{t("copy.slippage")} {bot.config.slippagePct}%</Badge>
        {bot.config.takeProfitLockPct !== null && <Badge tone="good">TP lock {bot.config.takeProfitLockPct}%</Badge>}
      </div>

      <dl className="grid grid-cols-4 gap-2">
        {stats.map(([k, v, c]) => (
          <div key={k}>
            <dt className="text-[10px] uppercase tracking-wider text-slate-500">{k}</dt>
            <dd className={cn("font-mono-num text-[13px] font-semibold", c)}>{v}</dd>
          </div>
        ))}
      </dl>

      <div className="rounded-lg border border-white/[0.07] bg-slate-950/50 p-3">
        <div className="mb-1.5 flex items-center justify-between text-[11px]">
          <span className="flex items-center gap-1.5 font-semibold text-slate-200"><ShieldCheck size={13} className="text-emerald-400" /> {t("portfolio.breaker")}</span>
          <Tooltip content={t("portfolio.breakerHint")}>
            <span className="font-mono-num text-slate-400">{fmtPct(s.drawdownPct, 1)} / {fmtPct(limit, 0)}</span>
          </Tooltip>
        </div>
        <Progress value={Math.min(100, ratio)} tone={tone} height={7} />
        <div className="mt-1.5 flex justify-between text-[10px] text-slate-500">
          <span>{t("portfolio.peak")}: {fmtUsd(Math.max(bot.peakEquity, s.equity), { digits: 0 })}</span>
          <span>{t("portfolio.floor")}: <span className="text-rose-300">{fmtUsd(s.equityFloor, { digits: 0 })}</span></span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-900/60 px-3 py-2 text-[11px]">
        <div>
          <div className="text-slate-500">{t("portfolio.accruedFee")}</div>
          <div className="font-mono-num font-semibold text-amber-300">{fmtUsd(s.accruedFee)}</div>
        </div>
        <div>
          <div className="text-slate-500">{t("portfolio.feesPaid")} ({bot.profitSharePct}%)</div>
          <div className="font-mono-num font-semibold text-slate-200">{fmtUsd(bot.feesPaid)}</div>
        </div>
        <div>
          <div className="text-slate-500">HWM</div>
          <div className="font-mono-num font-semibold text-slate-200">{fmtUsd(bot.highWaterMark, { digits: 0 })}</div>
        </div>
      </div>

      {bot.stopReason && (
        <div className={cn("flex items-start gap-2 rounded-lg border p-2.5 text-xs", bot.status === "stopped_breaker" ? "border-rose-500/40 bg-rose-500/[0.08] text-rose-200" : "border-emerald-500/30 bg-emerald-500/[0.07] text-emerald-200")}>
          <OctagonAlert size={14} className="mt-0.5 shrink-0" />
          <span>{bot.status === "stopped_breaker" ? t("portfolio.breakerTripped") : t("portfolio.tpLocked")} — {bot.stopReason}</span>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
        <span>{t("portfolio.positions", { n: bot.positions.length })} · {t("portfolio.ticks", { n: bot.ticks })} · {t("portfolio.skipped", { n: bot.skippedTrades })}</span>
        <div className="flex gap-1.5">
          {bot.status === "active" && <Button size="xs" variant="secondary" icon={<Pause size={11} />} onClick={() => pauseCopy(bot.id)}>{t("portfolio.pause")}</Button>}
          {bot.status === "paused" && <Button size="xs" variant="outline" icon={<Play size={11} />} onClick={() => resumeCopy(bot.id)}>{t("portfolio.resume")}</Button>}
          {bot.status !== "closed" && (
            <Button size="xs" variant={live ? "danger" : "primary"} icon={<Wallet size={11} />} onClick={() => closeCopy(bot.id)}>
              {live ? t("portfolio.closeWithdraw") : t("portfolio.withdraw")}
            </Button>
          )}
        </div>
      </div>
    </GlassCard>
  );
}
