"use client";

import { useState } from "react";
import { Bot, CheckCircle2, Copy, ShieldCheck, Target } from "lucide-react";
import type { Signal } from "@/types/signal";
import type { TranslationKey } from "@/types/i18n";
import { GlassCard } from "@/components/ui/GlassCard";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { Button, Field, NumberInput, Slider } from "@/components/ui/Controls";
import { Modal } from "@/components/ui/Modal";
import { axisPosition, computeSignalGeometry } from "@/services/signal.service";
import { seedSignalNote } from "@/data/seed-traders";
import { useTranslation } from "@/i18n";
import { useAppState } from "@/context/AppStateContext";
import { cn, fmtDateTime, fmtPct, fmtPrice, fmtUsd } from "@/lib/utils";

const STATUS_TONE: Record<Signal["status"], BadgeTone> = { ACTIVE: "info", TP_HIT: "good", SL_HIT: "bad" };

function RRBar({ s }: { s: Signal }) {
  const mid = (s.entryLow + s.entryHigh) / 2;
  const entry = axisPosition(s, mid) * 100;
  const cur = axisPosition(s, s.currentPrice) * 100;
  const long = s.direction === "LONG";
  const tps = [s.tp1, s.tp2, s.tp3].map((p) => axisPosition(s, p) * 100);
  const zoneL = axisPosition(s, s.entryLow) * 100;
  const zoneH = axisPosition(s, s.entryHigh) * 100;
  return (
    <div className="relative h-6 select-none" aria-hidden>
      <div className="absolute inset-x-0 top-2.5 flex h-2 overflow-hidden rounded-full">
        <div className={long ? "bg-rose-500/70" : "bg-emerald-500/70"} style={{ width: `${entry}%` }} />
        <div className={long ? "bg-emerald-500/70" : "bg-rose-500/70"} style={{ width: `${100 - entry}%` }} />
      </div>
      <div className="absolute top-1.5 h-3.5 rounded-sm border border-sky-300/70 bg-sky-400/30" style={{ left: `${Math.min(zoneL, zoneH)}%`, width: `${Math.max(1.5, Math.abs(zoneH - zoneL))}%` }} />
      {tps.map((p, i) => (
        <span key={i} className={cn("absolute top-1 h-4 w-0.5", s.tpHit > i ? "bg-white" : "bg-white/40")} style={{ left: `${p}%` }} />
      ))}
      <span className="absolute -top-0.5 text-[9px] leading-none text-white" style={{ left: `calc(${cur}% - 4px)` }}>▼</span>
    </div>
  );
}

export function SignalCard({ signal: s, onMirror, onVerify }: { signal: Signal; onMirror: (s: Signal) => void; onVerify: (s: Signal) => void }) {
  const { t, lang } = useTranslation();
  const geo = computeSignalGeometry(s);
  const note = s.source === "seed" ? (seedSignalNote(s.id, lang) ?? s.note) : s.note;
  const levels: [string, number, string, boolean][] = [
    ["TP1", s.tp1, "text-emerald-300", s.tpHit >= 1],
    ["TP2", s.tp2, "text-emerald-300", s.tpHit >= 2],
    ["TP3", s.tp3, "text-emerald-300", s.tpHit >= 3],
    ["SL", s.stopLoss, "text-rose-300", s.status === "SL_HIT"],
  ];
  return (
    <GlassCard glow={s.status === "TP_HIT" ? "emerald" : s.status === "SL_HIT" ? "rose" : "none"} className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-base font-bold text-slate-50">{s.symbol}</span>
            <Badge tone={s.direction === "LONG" ? "good" : "bad"}>{s.direction}</Badge>
            <span className="font-mono-num text-[11px] text-slate-500">{s.leverage}x</span>
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {s.traderName} · {fmtDateTime(s.createdAt)}
          </div>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Badge tone={STATUS_TONE[s.status]}>{t(`signal.status.${s.status}` as TranslationKey)}</Badge>
          {s.verified && <Badge tone="good" icon={<ShieldCheck size={10} />}>{t("signal.apiVerified")}</Badge>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-lg border border-sky-500/20 bg-sky-500/[0.05] p-2">
          <div className="text-[10px] uppercase tracking-wider text-slate-500">{t("signal.entryZone")}</div>
          <div className="font-mono-num font-semibold text-sky-200">{fmtPrice(s.entryLow)} – {fmtPrice(s.entryHigh)}</div>
        </div>
        <div className="rounded-lg border border-white/[0.07] bg-slate-950/50 p-2">
          <div className="text-[10px] uppercase tracking-wider text-slate-500">{t("signal.current")}</div>
          <div className="font-mono-num font-semibold text-slate-100">{fmtPrice(s.currentPrice)}</div>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {levels.map(([label, price, cls, hit]) => (
          <div key={label} className={cn("rounded-md border px-1.5 py-1 text-center", hit ? "border-white/25 bg-white/[0.07]" : "border-white/[0.06] bg-slate-950/40")}>
            <div className="flex items-center justify-center gap-0.5 text-[10px] text-slate-500">
              {label} {hit && label !== "SL" && <CheckCircle2 size={9} className="text-emerald-400" />}
            </div>
            <div className={cn("font-mono-num text-[11px] font-semibold", cls)}>{fmtPrice(price)}</div>
          </div>
        ))}
      </div>

      <div>
        <div className="mb-0.5 flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-500">
          <span>{t("signal.rrBar")}</span>
          <span className={cn("font-mono-num text-xs font-bold normal-case", geo.headlineRR >= 1.5 ? "text-emerald-300" : geo.headlineRR >= 1 ? "text-amber-300" : "text-rose-300")}>
            R:R 1:{s.rr.toFixed(2)}
          </span>
        </div>
        <RRBar s={s} />
        <div className="flex justify-between text-[10px] text-slate-600">
          <span>{t("signal.risk")} {fmtPct(geo.riskPct, 2)}</span>
          <span>TP3 +{fmtPct(geo.rewardPct[2], 2)}</span>
        </div>
      </div>

      {note && <p className="rounded-md bg-slate-950/50 px-2.5 py-1.5 text-[11.5px] italic leading-snug text-slate-400">“{note}”</p>}

      <div className="mt-auto flex gap-2">
        <Button size="sm" variant="primary" className="flex-1" icon={<Copy size={13} />} disabled={s.status !== "ACTIVE"} onClick={() => onMirror(s)}>
          {t("signal.mirror")}
        </Button>
        <Button size="sm" variant="outline" icon={<Bot size={13} />} onClick={() => onVerify(s)}>
          {t("signal.askAI")}
        </Button>
      </div>
    </GlassCard>
  );
}

export function MirrorSignalModal({ signal, onClose }: { signal: Signal | null; onClose: () => void }) {
  const { t } = useTranslation();
  const { wallet, mirrorSignal } = useAppState();
  const [margin, setMargin] = useState<number>(500);
  const [lev, setLev] = useState<number>(0);
  if (!signal) return null;
  const leverage = lev || Math.min(signal.leverage, 10);
  const valid = Number.isFinite(margin) && margin >= 10 && margin <= wallet;
  const geo = computeSignalGeometry(signal);
  const riskUsd = margin * leverage * (geo.riskPct / 100);
  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      title={`${t("signal.mirror")} — ${signal.symbol} ${signal.direction}`}
      subtitle={`${t("signal.entry")}: ${fmtPrice(signal.currentPrice)}`}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>{t("common.cancel")}</Button>
          <Button
            variant="primary"
            icon={<Target size={14} />}
            disabled={!valid}
            onClick={() => {
              if (mirrorSignal(signal.id, margin, leverage).ok) onClose();
            }}
          >
            {t("signal.mirror.confirm")}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label={t("signal.mirror.margin")} hint={`${t("copy.available")}: ${fmtUsd(wallet)}`} error={!valid ? t("err.allocationMax") : undefined}>
          <NumberInput value={margin} onChange={setMargin} prefix="$" />
        </Field>
        <Field label={<><span>{t("copy.maxLev")}</span><span className="font-mono-num text-amber-300">{leverage}x</span></>}>
          <Slider value={leverage} min={1} max={Math.max(signal.leverage, 2)} onChange={setLev} />
        </Field>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-lg bg-slate-900/70 p-2.5">
            <div className="text-slate-500">{t("signal.mirror.notional")}</div>
            <div className="font-mono-num font-semibold text-slate-100">{fmtUsd(valid ? margin * leverage : 0)}</div>
          </div>
          <div className="rounded-lg bg-slate-900/70 p-2.5">
            <div className="text-slate-500">{t("signal.mirror.riskAtStop")}</div>
            <div className="font-mono-num font-semibold text-rose-300">{fmtUsd(valid ? -riskUsd : 0)}</div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
