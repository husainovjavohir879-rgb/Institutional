"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Sparkles, TriangleAlert, XCircle } from "lucide-react";
import type { Signal } from "@/types/signal";
import type { CheckStatus, SignalVerification } from "@/types/ai";
import type { TranslationKey } from "@/types/i18n";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Controls";
import { AIErrorBox } from "./AIErrorBox";
import { useTranslation } from "@/i18n";
import { useAppState } from "@/context/AppStateContext";
import { computeSignalGeometry } from "@/services/signal.service";
import { getTraderById } from "@/data/seed-traders";
import { analyzeTrader } from "@/services/analytics.service";
import { postAI } from "@/lib/ai-client";
import { cn, fmtPct, fmtPrice } from "@/lib/utils";

const ICON = {
  pass: <CheckCircle2 size={14} className="text-emerald-400" />,
  warn: <TriangleAlert size={14} className="text-amber-400" />,
  fail: <XCircle size={14} className="text-rose-400" />,
};

function CheckRow({ status, item, comment }: { status: CheckStatus; item: string; comment: string }) {
  return (
    <li className="flex gap-2.5 rounded-lg border border-white/[0.06] bg-slate-900/60 p-2.5">
      <span className="mt-0.5">{ICON[status]}</span>
      <div className="min-w-0">
        <div className="text-xs font-semibold text-slate-200">{item}</div>
        <div className="text-[11px] leading-relaxed text-slate-400">{comment}</div>
      </div>
    </li>
  );
}

export function AISignalVerifier({ signal, open, onClose }: { signal: Signal | null; open: boolean; onClose: () => void }) {
  const { t, lang } = useTranslation();
  const { settings } = useAppState();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ id: string; data: SignalVerification } | null>(null);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);

  const geo = useMemo(() => (signal ? computeSignalGeometry(signal) : null), [signal]);
  const trust = useMemo(() => {
    const tr = signal ? getTraderById(signal.traderId) : undefined;
    return tr ? analyzeTrader(tr).metrics.trustScore : null;
  }, [signal]);

  const local = useMemo(() => {
    if (!signal || !geo) return [];
    const rows: { status: CheckStatus; item: string; comment: string }[] = [];
    rows.push(
      geo.valid
        ? { status: "pass", item: t("sigv.geometry"), comment: t("sigv.geometry.ok") }
        : { status: "fail", item: t("sigv.geometry"), comment: t("sigv.geometry.bad") },
    );
    rows.push({
      status: geo.rr[1] >= 2 ? "pass" : geo.rr[1] >= 1 ? "warn" : "fail",
      item: t("sigv.rr"),
      comment: t("sigv.rr.detail", { a: geo.rr[0].toFixed(2), b: geo.rr[1].toFixed(2), c: geo.rr[2].toFixed(2) }),
    });
    const liqDist = 100 / Math.max(1, signal.leverage);
    rows.push({
      status: liqDist > geo.riskPct * 1.5 ? "pass" : liqDist > geo.riskPct ? "warn" : "fail",
      item: t("sigv.liquidation"),
      comment: t("sigv.liquidation.detail", { liq: liqDist.toFixed(2), stop: geo.riskPct.toFixed(2), lev: signal.leverage }),
    });
    rows.push({
      status: geo.riskPct <= 3 ? "pass" : geo.riskPct <= 8 ? "warn" : "fail",
      item: t("sigv.stopDistance"),
      comment: t("sigv.stopDistance.detail", { v: geo.riskPct.toFixed(2) }),
    });
    const mid = geo.entryMid;
    const chase = (Math.abs(signal.currentPrice - mid) / mid) * 100;
    rows.push({
      status: chase < geo.riskPct * 0.5 ? "pass" : chase < geo.riskPct ? "warn" : "fail",
      item: t("sigv.entry"),
      comment: t("sigv.entry.detail", { price: fmtPrice(signal.currentPrice), pct: chase.toFixed(2) }),
    });
    rows.push({
      status: signal.verified ? "pass" : "warn",
      item: t("sigv.provider"),
      comment: trust !== null ? t("sigv.provider.trust", { v: trust }) : t(signal.verified ? "sigv.provider.verified" : "sigv.provider.unverified"),
    });
    return rows;
  }, [signal, geo, t, trust]);

  if (!signal || !geo) return null;

  const run = async () => {
    setLoading(true);
    setError(null);
    const res = await postAI<SignalVerification>(
      "/api/ai/verify-signal",
      {
        signal: {
          symbol: signal.symbol, market: signal.market, direction: signal.direction, entryLow: signal.entryLow, entryHigh: signal.entryHigh,
          tp1: signal.tp1, tp2: signal.tp2, tp3: signal.tp3, stopLoss: signal.stopLoss, leverage: signal.leverage,
          currentPrice: signal.currentPrice, traderName: signal.traderName, verified: signal.verified,
        },
        geometry: { riskPct: geo.riskPct, rewardPct: geo.rewardPct, rr: geo.rr, headlineRR: geo.headlineRR, issues: geo.issues },
        traderTrust: trust,
      },
      settings.openaiKey,
      lang,
    );
    setLoading(false);
    if (res.ok) setResult({ id: signal.id, data: res.data });
    else setError(res.error);
  };

  const ai = result && result.id === signal.id ? result.data : null;
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={
        <span className="flex items-center gap-2">
          {t("sigv.title")} — {signal.symbol}
          <Badge tone={signal.direction === "LONG" ? "good" : "bad"}>{signal.direction}</Badge>
        </span>
      }
      subtitle={`${signal.traderName} · ${fmtPrice(signal.entryLow)}–${fmtPrice(signal.entryHigh)} · SL ${fmtPrice(signal.stopLoss)}`}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            [t("sigv.risk"), fmtPct(geo.riskPct, 2), "text-rose-300"],
            ["R:R TP1", `1:${geo.rr[0].toFixed(2)}`, geo.rr[0] >= 1 ? "text-emerald-300" : "text-rose-300"],
            ["R:R TP2", `1:${geo.rr[1].toFixed(2)}`, geo.rr[1] >= 1 ? "text-emerald-300" : "text-rose-300"],
            ["R:R TP3", `1:${geo.rr[2].toFixed(2)}`, geo.rr[2] >= 1 ? "text-emerald-300" : "text-rose-300"],
          ].map(([l, v, c]) => (
            <div key={l} className="rounded-lg border border-white/[0.07] bg-slate-900/60 p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">{l}</div>
              <div className={cn("font-mono-num text-base font-semibold", c)}>{v}</div>
            </div>
          ))}
        </div>

        <div>
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">{t("sigv.local")}</h4>
          <ul className="grid gap-2 sm:grid-cols-2">
            {local.map((r, i) => (
              <CheckRow key={i} {...r} />
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-sky-500/25 bg-sky-500/[0.05] p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h4 className="flex items-center gap-1.5 text-sm font-semibold text-slate-100">
              <Sparkles size={14} className="text-sky-400" /> {t("sigv.ai")}
            </h4>
            <Button size="sm" variant="primary" loading={loading} onClick={run}>
              {ai ? t("ai.audit.rerun") : t("sigv.run")}
            </Button>
          </div>
          {error && <AIErrorBox code={error.code} message={error.message} />}
          {ai && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-3">
                <Badge tone={ai.verdict === "GOOD" ? "good" : ai.verdict === "ACCEPTABLE" ? "warn" : "bad"} className="!px-2.5 !py-1 !text-xs">
                  {t(`sigv.verdict.${ai.verdict}` as TranslationKey)}
                </Badge>
                <span className="font-mono-num text-sm text-slate-300">{ai.score}/100</span>
              </div>
              <p className="text-[13px] leading-relaxed text-slate-300">{ai.summary}</p>
              <ul className="grid gap-2 sm:grid-cols-2">
                {ai.checklist.map((c, i) => (
                  <CheckRow key={i} status={c.status} item={c.item} comment={c.comment} />
                ))}
              </ul>
            </div>
          )}
          {!ai && !error && !loading && <p className="text-xs text-slate-500">{t("sigv.hint")}</p>}
        </div>
        <p className="text-[10px] text-slate-600">{t("ai.disclaimer")}</p>
      </div>
    </Modal>
  );
}
