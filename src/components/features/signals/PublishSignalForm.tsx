"use client";

import { useMemo, useState } from "react";
import { Send, Wand2 } from "lucide-react";
import type { PublishSignalInput } from "@/types/signal";
import type { TranslationKey } from "@/types/i18n";
import { Button, Field, NumberInput, Segmented, Select, TextInput } from "@/components/ui/Controls";
import { SYMBOLS, marketFeed } from "@/lib/market";
import { publishSignalSchema } from "@/lib/validators";
import { computeSignalGeometry } from "@/services/signal.service";
import { useTranslation } from "@/i18n";
import { useAppState } from "@/context/AppStateContext";
import { cn, priceDecimals, round } from "@/lib/utils";

const EMPTY: PublishSignalInput = {
  symbol: "BTC/USDT", direction: "LONG", entryLow: NaN, entryHigh: NaN, tp1: NaN, tp2: NaN, tp3: NaN, stopLoss: NaN, leverage: 5, note: "",
};

export function PublishSignalForm() {
  const { t } = useTranslation();
  const { publishUserSignal, settings } = useAppState();
  const [f, setF] = useState<PublishSignalInput>(EMPTY);
  const [touched, setTouched] = useState(false);
  const connected = !!settings.exchange?.connected;

  const parsed = useMemo(() => publishSignalSchema.safeParse(f), [f]);
  const errors = useMemo(() => {
    const out: Record<string, string> = {};
    if (!parsed.success) for (const i of parsed.error.issues) out[String(i.path[0])] ??= i.message;
    return out;
  }, [parsed]);
  const geo = parsed.success ? computeSignalGeometry(parsed.data) : null;
  const set = (p: Partial<PublishSignalInput>) => setF((x) => ({ ...x, ...p }));
  const err = (k: string) => (touched && errors[k] ? t(errors[k] as TranslationKey) : undefined);

  const autofill = () => {
    const px = marketFeed.get(f.symbol);
    const d = priceDecimals(px);
    const r = (n: number) => round(n, d);
    const long = f.direction === "LONG";
    const s = long ? 1 : -1;
    set({
      entryLow: r(px * (1 - 0.0008)),
      entryHigh: r(px * (1 + 0.0008)),
      stopLoss: r(px * (1 - s * 0.007)),
      tp1: r(px * (1 + s * 0.007)),
      tp2: r(px * (1 + s * 0.014)),
      tp3: r(px * (1 + s * 0.024)),
    });
  };

  const submit = () => {
    setTouched(true);
    if (!parsed.success || !connected) return;
    const sig = publishUserSignal(parsed.data);
    if (sig) {
      setF({ ...EMPTY, symbol: f.symbol, direction: f.direction });
      setTouched(false);
    }
  };

  const num = (k: keyof PublishSignalInput, label: string) => (
    <Field label={label} error={err(k)}>
      <NumberInput value={Number.isNaN(f[k] as number) ? null : (f[k] as number)} onChange={(n) => set({ [k]: n } as Partial<PublishSignalInput>)} />
    </Field>
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={t("publish.symbol")} error={err("symbol")}>
          <Select value={f.symbol} onChange={(e) => set({ symbol: e.target.value })}>
            {Object.keys(SYMBOLS).map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
        </Field>
        <Field label={t("publish.direction")}>
          <Segmented value={f.direction} onChange={(v) => set({ direction: v })} options={[{ id: "LONG", label: "LONG" }, { id: "SHORT", label: "SHORT" }]} />
        </Field>
        <Field label={t("publish.leverage")} error={err("leverage")}>
          <NumberInput value={f.leverage} onChange={(n) => set({ leverage: n })} suffix="x" />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {num("entryLow", t("publish.entryLow"))}
        {num("entryHigh", t("publish.entryHigh"))}
        {num("stopLoss", t("publish.sl"))}
        {num("tp1", "TP1")}
        {num("tp2", "TP2")}
        {num("tp3", "TP3")}
      </div>
      <Field label={t("publish.note")}>
        <TextInput value={f.note ?? ""} onChange={(e) => set({ note: e.target.value })} maxLength={280} />
      </Field>

      {geo && (
        <div className="flex flex-wrap gap-x-5 gap-y-1 rounded-lg border border-white/[0.07] bg-slate-950/50 px-3 py-2 text-xs">
          <span className="text-slate-500">{t("publish.preview")}:</span>
          <span>R:R TP1 <b className={cn("font-mono-num", geo.rr[0] >= 1 ? "text-emerald-300" : "text-rose-300")}>1:{geo.rr[0]}</b></span>
          <span>TP2 <b className={cn("font-mono-num", geo.rr[1] >= 1 ? "text-emerald-300" : "text-rose-300")}>1:{geo.rr[1]}</b></span>
          <span>TP3 <b className="font-mono-num text-emerald-300">1:{geo.rr[2]}</b></span>
          <span className="text-slate-500">{t("signal.risk")} <b className="font-mono-num text-rose-300">{geo.riskPct.toFixed(2)}%</b></span>
        </div>
      )}

      {!connected && <p className="rounded-lg border border-amber-500/30 bg-amber-500/[0.07] p-2.5 text-xs text-amber-200">{t("publish.needConnection")}</p>}
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" icon={<Send size={14} />} disabled={!connected} onClick={submit}>{t("publish.submit")}</Button>
        <Button variant="ghost" icon={<Wand2 size={14} />} onClick={autofill}>{t("publish.autofill")}</Button>
      </div>
    </div>
  );
}
