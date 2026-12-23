"use client";

import type { EquityPoint } from "@/types/trader";
import { TimeSeriesChart } from "./TimeSeriesChart";
import { fmtDateTime, fmtPct, fmtUsd } from "@/lib/utils";
import { useTranslation } from "@/i18n";

export function EquityCurveSVG({ points, startEquity, height = 280 }: { points: EquityPoint[]; startEquity: number; height?: number }) {
  const { t } = useTranslation();
  const last = points[points.length - 1]?.equity ?? startEquity;
  const color = last >= startEquity ? "#34d399" : "#fb7185";
  return (
    <TimeSeriesChart
      data={points.map((p) => ({ t: p.t, v: p.equity }))}
      height={height}
      color={color}
      baseline={startEquity}
      step
      ariaLabel={t("chart.equity")}
      formatY={(n) => fmtUsd(n, { digits: 0, compact: true })}
      renderTip={(p) => (
        <div className="space-y-0.5">
          <div className="text-slate-400">{fmtDateTime(p.t)}</div>
          <div className="font-semibold tabular-nums text-slate-100">{fmtUsd(p.v)}</div>
          <div className={p.v >= startEquity ? "text-emerald-400" : "text-rose-400"}>
            {fmtPct(((p.v - startEquity) / startEquity) * 100, 2, true)} {t("chart.sinceStart")}
          </div>
        </div>
      )}
    />
  );
}
