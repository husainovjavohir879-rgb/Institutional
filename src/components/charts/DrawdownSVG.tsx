"use client";

import type { DrawdownPoint } from "@/types/trader";
import { TimeSeriesChart } from "./TimeSeriesChart";
import { fmtDateTime, fmtPct } from "@/lib/utils";
import { useTranslation } from "@/i18n";

/** Underwater chart: 0% at the top, drawdown plunging downward. */
export function DrawdownSVG({ points, height = 170 }: { points: DrawdownPoint[]; height?: number }) {
  const { t } = useTranslation();
  const maxDd = Math.max(1, ...points.map((p) => p.ddPct));
  return (
    <TimeSeriesChart
      data={points.map((p) => ({ t: p.t, v: -p.ddPct }))}
      height={height}
      color="#fb7185"
      baseline={0}
      yDomain={[-(maxDd * 1.15), 0]}
      step
      ariaLabel={t("chart.drawdown")}
      formatY={(n) => `${n.toFixed(0)}%`}
      renderTip={(p) => (
        <div className="space-y-0.5">
          <div className="text-slate-400">{fmtDateTime(p.t)}</div>
          <div className="font-semibold tabular-nums text-rose-300">{fmtPct(-p.v, 2)}</div>
          <div className="text-slate-400">{t("chart.belowPeak")}</div>
        </div>
      )}
    />
  );
}
