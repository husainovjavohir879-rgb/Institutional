"use client";

import { useMemo } from "react";
import { X } from "lucide-react";
import type { CopyBot } from "@/types/copy-trading";
import type { TranslationKey } from "@/types/i18n";
import { GlassCard, SectionTitle } from "@/components/ui/GlassCard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Controls";
import { positionPnl } from "@/services/copy-engine.service";
import { useTranslation } from "@/i18n";
import { useAppState } from "@/context/AppStateContext";
import { calcPositionPnl, cn, fmtDateTime, fmtPct, fmtPrice, fmtUsd, pnlColor } from "@/lib/utils";

interface Row {
  id: string;
  source: string;
  kind: "copy" | "signal";
  symbol: string;
  direction: "LONG" | "SHORT";
  leverage: string;
  margin: number;
  entry: number;
  mark: number;
  pnl: number;
  closeId?: string;
}

export function OpenPositionsTable({ copies }: { copies: CopyBot[] }) {
  const { t } = useTranslation();
  const { mirrored, signals, closeMirrored } = useAppState();

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    for (const b of copies) {
      for (const p of b.positions) {
        out.push({
          id: p.id, source: b.traderName, kind: "copy", symbol: p.symbol, direction: p.direction,
          leverage: p.leverage === p.masterLeverage ? `${p.leverage}x` : `${p.masterLeverage}x→${p.leverage}x`,
          margin: p.marginUsd, entry: p.entryPrice, mark: p.markPrice, pnl: positionPnl(p),
        });
      }
    }
    for (const m of mirrored.filter((x) => x.status === "open")) {
      const sig = signals.find((s) => s.id === m.signalId);
      const mark = sig?.currentPrice ?? m.entryPrice;
      out.push({
        id: m.id, source: sig?.traderName ?? "Signal", kind: "signal", symbol: m.symbol, direction: m.direction, leverage: `${m.leverage}x`,
        margin: m.marginUsd, entry: m.entryPrice, mark, pnl: calcPositionPnl(m.direction, m.entryPrice, mark, m.marginUsd, m.leverage), closeId: m.id,
      });
    }
    return out;
  }, [copies, mirrored, signals]);

  const total = rows.reduce((a, r) => a + r.pnl, 0);

  return (
    <GlassCard padded={false} className="overflow-hidden">
      <div className="p-4 pb-2">
        <SectionTitle className="!mb-0" right={<span className={cn("font-mono-num text-sm font-semibold", pnlColor(total))}>{fmtUsd(total, { sign: true })}</span>}>
          {t("portfolio.openPositions")} ({rows.length})
        </SectionTitle>
      </div>
      {rows.length === 0 ? (
        <p className="px-4 pb-6 pt-3 text-center text-xs text-slate-500">{t("portfolio.noPositions")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead>
              <tr className="border-y border-white/[0.07] text-[10px] uppercase tracking-wider text-slate-500">
                {[t("table.source"), t("table.symbol"), t("table.side"), t("table.lev"), t("table.margin"), t("table.entry"), t("table.mark"), t("table.floating"), ""].map((h, i) => (
                  <th key={i} className={cn("px-3 py-2 font-medium", i >= 3 && "text-right")}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-white/[0.04] hover:bg-white/[0.03]">
                  <td className="px-3 py-2"><span className="text-slate-300">{r.source}</span> {r.kind === "signal" && <Badge tone="violet">{t("table.signal")}</Badge>}</td>
                  <td className="px-3 py-2 font-medium text-slate-200">{r.symbol}</td>
                  <td className="px-3 py-2"><Badge tone={r.direction === "LONG" ? "good" : "bad"}>{r.direction}</Badge></td>
                  <td className="px-3 py-2 text-right font-mono-num">{r.leverage}</td>
                  <td className="px-3 py-2 text-right font-mono-num">{fmtUsd(r.margin)}</td>
                  <td className="px-3 py-2 text-right font-mono-num text-slate-400">{fmtPrice(r.entry)}</td>
                  <td className="px-3 py-2 text-right font-mono-num text-slate-200">{fmtPrice(r.mark)}</td>
                  <td className={cn("px-3 py-2 text-right font-mono-num font-semibold", pnlColor(r.pnl))}>
                    {fmtUsd(r.pnl, { sign: true })} <span className="text-[10px] opacity-70">({fmtPct((r.pnl / r.margin) * 100, 1, true)})</span>
                  </td>
                  <td className="px-3 py-2 text-right">
                    {r.closeId && <Button size="xs" variant="ghost" icon={<X size={11} />} onClick={() => closeMirrored(r.closeId!)}>{t("portfolio.close")}</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </GlassCard>
  );
}

export function ClosedHistory({ copies }: { copies: CopyBot[] }) {
  const { t } = useTranslation();
  const { mirrored } = useAppState();
  const rows = useMemo(() => {
    const all = [
      ...copies.flatMap((b) => b.closed.map((c) => ({ id: c.id, source: b.traderName, symbol: c.symbol, direction: c.direction, margin: c.marginUsd, entry: c.entryPrice, exit: c.exitPrice, pnl: c.pnlUsd, reason: c.reason as string, ts: c.closedAt }))),
      ...mirrored.filter((m) => m.status === "closed").map((m) => ({ id: m.id, source: t("table.signal"), symbol: m.symbol, direction: m.direction, margin: m.marginUsd, entry: m.entryPrice, exit: m.exitPrice ?? m.entryPrice, pnl: m.pnlUsd ?? 0, reason: "signal", ts: m.closedAt ?? 0 })),
    ];
    return all.sort((a, b) => b.ts - a.ts).slice(0, 15);
  }, [copies, mirrored, t]);
  if (!rows.length) return null;
  return (
    <GlassCard padded={false} className="overflow-hidden">
      <div className="p-4 pb-2"><SectionTitle className="!mb-0">{t("portfolio.closedHistory")}</SectionTitle></div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-xs">
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-white/[0.04]">
                <td className="whitespace-nowrap px-3 py-2 text-slate-500">{fmtDateTime(r.ts).replace(" UTC", "")}</td>
                <td className="px-3 py-2 text-slate-300">{r.source}</td>
                <td className="px-3 py-2 font-medium text-slate-200">{r.symbol}</td>
                <td className="px-3 py-2"><Badge tone={r.direction === "LONG" ? "good" : "bad"}>{r.direction}</Badge></td>
                <td className="px-3 py-2"><Badge tone={r.pnl >= 0 ? "good" : r.reason === "breaker" || r.reason === "liquidation" ? "bad" : "warn"}>{r.reason === "signal" ? t("table.signal") : t(`evt.reason.${r.reason}` as TranslationKey)}</Badge></td>
                <td className={cn("px-3 py-2 text-right font-mono-num font-semibold", pnlColor(r.pnl))}>{fmtUsd(r.pnl, { sign: true })}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </GlassCard>
  );
}
