"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertOctagon, Gauge, Rocket, Scale, ShieldCheck, Wallet } from "lucide-react";
import type { MasterTrader } from "@/types/trader";
import type { CopyConfig } from "@/types/copy-trading";
import type { TranslationKey } from "@/types/i18n";
import { Modal } from "@/components/ui/Modal";
import { Button, Field, NumberInput, Slider, Toggle } from "@/components/ui/Controls";
import { Badge } from "@/components/ui/Badge";
import { RiskFlagChips } from "./RiskFlags";
import { useTranslation } from "@/i18n";
import { useAppState } from "@/context/AppStateContext";
import { analyzeTrader } from "@/services/analytics.service";
import { defaultCopyConfig, previewSizing } from "@/services/copy-engine.service";
import { createCopyConfigSchema } from "@/lib/validators";
import { cn, fmtPct, fmtUsd } from "@/lib/utils";

export function CopyConfigModal({ trader, open, onClose }: { trader: MasterTrader | null; open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { wallet, startCopy } = useAppState();
  const [cfg, setCfg] = useState<CopyConfig | null>(null);
  const [ack, setAck] = useState(false);
  const [tpLockOn, setTpLockOn] = useState(false);

  useEffect(() => {
    if (open && trader) {
      const d = defaultCopyConfig(trader, wallet);
      setCfg(d);
      setTpLockOn(false);
      setAck(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, trader?.id]);

  const analysis = trader ? analyzeTrader(trader) : null;
  const danger = analysis?.flags.some((f) => f.severity === "critical") ?? false;
  const maxLev = useMemo(() => (trader ? Math.max(...trader.trades.map((x) => x.leverage), 1) : 1), [trader]);

  const validation = useMemo(() => {
    if (!cfg) return { ok: false, errors: {} as Record<string, string> };
    const payload = { ...cfg, takeProfitLockPct: tpLockOn ? (cfg.takeProfitLockPct ?? NaN) : null };
    const res = createCopyConfigSchema(wallet).safeParse(payload);
    if (res.success) return { ok: true, errors: {} as Record<string, string> };
    const errors: Record<string, string> = {};
    for (const i of res.error.issues) {
      const key = String(i.path[0] ?? "form");
      if (!errors[key]) errors[key] = i.message;
    }
    return { ok: false, errors };
  }, [cfg, tpLockOn, wallet]);

  if (!trader || !cfg || !analysis) return null;
  const set = (patch: Partial<CopyConfig>) => setCfg({ ...cfg, ...patch });
  const err = (k: string) => (validation.errors[k] ? t(validation.errors[k] as TranslationKey) : undefined);
  const preview = previewSizing(trader, { ...cfg, allocation: Number.isFinite(cfg.allocation) ? cfg.allocation : 0 });
  const floor = (Number.isFinite(cfg.allocation) ? cfg.allocation : 0) * (1 - cfg.maxDrawdownPct / 100);

  const submit = () => {
    if (!validation.ok) return;
    const res = startCopy({ ...cfg, takeProfitLockPct: tpLockOn ? cfg.takeProfitLockPct : null });
    if (res.ok) {
      onClose();
      router.push("/portfolio");
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={t("copy.title", { name: trader.name })}
      subtitle={t("copy.subtitle")}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-500">
            {t("copy.available")}: <span className="font-mono-num text-slate-300">{fmtUsd(wallet)}</span>
          </span>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>{t("common.cancel")}</Button>
            <Button variant="primary" icon={<Rocket size={15} />} disabled={!validation.ok || (danger && !ack)} onClick={submit}>
              {t("copy.confirm")}
            </Button>
          </div>
        </div>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-5">
          {danger && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/[0.08] p-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-rose-300">
                <AlertOctagon size={16} /> {t("copy.dangerTitle")}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-rose-100/80">{t("copy.dangerBody")}</p>
              <div className="mt-2"><RiskFlagChips flags={analysis.flags.filter((f) => f.severity !== "ok")} /></div>
              <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-rose-100">
                <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="accent-rose-500" />
                {t("copy.dangerAck")}
              </label>
            </div>
          )}

          <section className="space-y-3">
            <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400"><Wallet size={13} /> {t("copy.allocation")}</h4>
            <Field label={t("copy.allocationAmount")} error={err("allocation")}>
              <NumberInput value={cfg.allocation} onChange={(n) => set({ allocation: n })} prefix="$" />
            </Field>
            <div className="flex gap-1.5">
              {[10, 25, 50, 100].map((p) => (
                <button key={p} type="button" onClick={() => set({ allocation: Math.floor((wallet * p) / 100) })} className="flex-1 rounded-md border border-white/10 py-1 text-[11px] text-slate-400 transition hover:border-emerald-500/40 hover:text-emerald-300">
                  {p}%
                </button>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400"><Scale size={13} /> {t("copy.sizing")}</h4>
            <div className="grid gap-2 sm:grid-cols-2">
              {(["proportional", "fixed"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => set({ sizingMode: m })}
                  className={cn("rounded-lg border p-3 text-left transition", cfg.sizingMode === m ? "border-emerald-500/60 bg-emerald-500/[0.08]" : "border-white/10 hover:border-white/25")}
                >
                  <div className="text-sm font-semibold text-slate-100">{t(`copy.sizing.${m}` as TranslationKey)}</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-slate-400">{t(`copy.sizing.${m}.desc` as TranslationKey)}</div>
                </button>
              ))}
            </div>
            {cfg.sizingMode === "fixed" && (
              <Field label={t("copy.fixedMargin")} error={err("fixedMarginUsd")}>
                <NumberInput value={cfg.fixedMarginUsd} onChange={(n) => set({ fixedMarginUsd: n })} prefix="$" />
              </Field>
            )}
          </section>

          <section className="space-y-4">
            <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400"><ShieldCheck size={13} /> {t("copy.guardrails")}</h4>
            <Field label={<><span>{t("copy.maxDd")}</span><span className="font-mono-num text-rose-300">{fmtPct(cfg.maxDrawdownPct, 0)}</span></>} hint={t("copy.maxDdHint")} error={err("maxDrawdownPct")}>
              <Slider value={cfg.maxDrawdownPct} min={3} max={60} onChange={(n) => set({ maxDrawdownPct: n })} />
            </Field>
            <Field label={<><span>{t("copy.maxLev")}</span><span className="font-mono-num text-amber-300">{cfg.maxLeverage}x</span></>} hint={t("copy.maxLevHint", { max: maxLev })} error={err("maxLeverage")}>
              <Slider value={cfg.maxLeverage} min={1} max={Math.max(maxLev, 2)} onChange={(n) => set({ maxLeverage: n })} />
            </Field>
            <Field label={<><span>{t("copy.slippage")}</span><span className="font-mono-num text-sky-300">{fmtPct(cfg.slippagePct, 2)}</span></>} hint={t("copy.slippageHint")} error={err("slippagePct")}>
              <Slider value={cfg.slippagePct} min={0.05} max={2} step={0.05} onChange={(n) => set({ slippagePct: n })} />
            </Field>
            <div>
              <Toggle checked={tpLockOn} onChange={(v) => { setTpLockOn(v); if (v && cfg.takeProfitLockPct === null) set({ takeProfitLockPct: 25 }); }} label={t("copy.tpLock")} />
              {tpLockOn && (
                <div className="mt-2 max-w-[200px]">
                  <Field label={t("copy.tpLockPct")} error={err("takeProfitLockPct")}>
                    <NumberInput value={cfg.takeProfitLockPct} onChange={(n) => set({ takeProfitLockPct: n })} suffix="%" />
                  </Field>
                </div>
              )}
              <p className="mt-1 text-[11px] text-slate-500">{t("copy.tpLockHint")}</p>
            </div>
          </section>
        </div>

        <aside className="space-y-3 lg:sticky lg:top-0 lg:self-start">
          <div className="rounded-xl border border-white/10 bg-slate-900/70 p-4">
            <h4 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400"><Gauge size={13} /> {t("copy.preview")}</h4>
            {preview ? (
              <dl className="space-y-2 text-xs">
                <Row k={t("copy.preview.trade")} v={`${preview.trade.symbol} ${preview.trade.direction}`} />
                <Row k={t("copy.preview.masterMargin")} v={fmtUsd(preview.trade.marginUsd)} />
                <Row k={t("copy.preview.ratio")} v={`${(preview.sizing.ratio * 100).toFixed(2)}%`} />
                <Row k={t("copy.preview.yourMargin")} v={fmtUsd(preview.sizing.marginUsd)} strong />
                <Row
                  k={t("copy.preview.leverage")}
                  v={<span>{preview.trade.leverage}x → <span className={preview.sizing.leverageCapped ? "text-amber-300" : ""}>{preview.sizing.leverage}x</span></span>}
                />
                <Row k={t("copy.preview.notional")} v={fmtUsd(preview.sizing.notionalUsd)} />
              </dl>
            ) : null}
          </div>
          <div className="space-y-2 rounded-xl border border-white/10 bg-slate-900/70 p-4 text-xs">
            <Row k={t("copy.floor")} v={<span className="text-rose-300">{fmtUsd(floor)}</span>} />
            <Row k={t("copy.perfFee")} v={<span>{trader.profitSharePct}% <Badge tone="info">HWM</Badge></span>} />
            <Row k={t("metric.trust")} v={analysis.metrics.trustScore} />
            <p className="pt-1 text-[11px] leading-relaxed text-slate-500">{t("copy.perfFeeHint")}</p>
          </div>
        </aside>
      </div>
    </Modal>
  );
}

function Row({ k, v, strong }: { k: string; v: React.ReactNode; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-slate-500">{k}</dt>
      <dd className={cn("font-mono-num", strong ? "text-sm font-semibold text-emerald-300" : "text-slate-200")}>{v}</dd>
    </div>
  );
}
