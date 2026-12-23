"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Link2, Link2Off, ShieldCheck, XCircle } from "lucide-react";
import { Button, Field, Select, TextInput } from "@/components/ui/Controls";
import { Badge } from "@/components/ui/Badge";
import { useTranslation } from "@/i18n";
import { useAppState } from "@/context/AppStateContext";
import { EXCHANGE_REGISTRY, createExchangeAdapter } from "@/core/adapters/mock-exchange.adapter";
import type { ExchangeAccountSummary, ExchangeConnectionResult } from "@/core/adapters/exchange-adapter.interface";
import { exchangeKeySchema } from "@/lib/validators";
import { fmtUsd, maskKey } from "@/lib/utils";
import type { TranslationKey } from "@/types/i18n";

/** Simulated Read-Only API connector (IExchangeAdapter). Rejects any key with withdraw / trade rights. */
export function ExchangeConnector() {
  const { t } = useTranslation();
  const { settings, updateSettings, notifyConnected } = useConnectedNotify();
  const conn = settings.exchange;
  const [exchangeId, setExchangeId] = useState(conn?.exchangeId ?? "mock");
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ExchangeConnectionResult | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [summary, setSummary] = useState<ExchangeAccountSummary | null>(null);

  const adapter = useMemo(() => createExchangeAdapter(exchangeId), [exchangeId]);

  useEffect(() => {
    if (!conn?.connected) {
      setSummary(null);
      return;
    }
    let live = true;
    void createExchangeAdapter(conn.exchangeId).getAccountSummary().then((s) => live && setSummary(s));
    return () => {
      live = false;
    };
  }, [conn?.connected, conn?.exchangeId]);

  const connect = async () => {
    setFormError(null);
    setResult(null);
    const parsed = exchangeKeySchema.safeParse({ apiKey: apiKey.trim(), apiSecret: apiSecret.trim() });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "");
      return;
    }
    setBusy(true);
    const res = await adapter.validateCredentials(parsed.data);
    setBusy(false);
    setResult(res);
    if (res.ok) {
      updateSettings({
        exchange: { exchangeId, connected: true, accountId: res.accountId ?? "", maskedKey: maskKey(parsed.data.apiKey), connectedAt: Date.now() },
      });
      notifyConnected(adapter.displayName);
      setApiKey("");
      setApiSecret("");
    }
  };

  const disconnect = () => {
    updateSettings({ exchange: null });
    setResult(null);
  };

  const perms = result?.permissions ?? { read: true, trade: false, withdraw: false };

  if (conn?.connected) {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
            <CheckCircle2 size={16} /> {t("exch.connected")}
          </span>
          <Badge tone="good" icon={<ShieldCheck size={11} />}>{t("exch.verified")}</Badge>
        </div>
        <dl className="grid grid-cols-2 gap-2 text-xs">
          {[
            [t("exch.exchange"), EXCHANGE_REGISTRY.find((e) => e.id === conn.exchangeId)?.displayName ?? conn.exchangeId],
            [t("exch.account"), conn.accountId],
            [t("exch.key"), conn.maskedKey],
            [t("exch.equity"), summary ? fmtUsd(summary.equityUsd, { digits: 0 }) : "…"],
          ].map(([k, v]) => (
            <div key={k} className="rounded-lg border border-white/[0.07] bg-slate-900/60 px-3 py-2">
              <dt className="text-[10px] uppercase tracking-wider text-slate-500">{k}</dt>
              <dd className="mt-0.5 truncate font-mono-num text-slate-200">{v}</dd>
            </div>
          ))}
        </dl>
        <PermissionList read trade={false} withdraw={false} />
        <Button size="sm" variant="ghost" icon={<Link2Off size={14} />} onClick={disconnect}>
          {t("exch.disconnect")}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <Field label={t("exch.exchange")}>
        <Select value={exchangeId} onChange={(e) => setExchangeId(e.target.value)}>
          {EXCHANGE_REGISTRY.map((e) => (
            <option key={e.id} value={e.id}>
              {e.displayName}
              {e.live ? "" : ` (${t("exch.soon")})`}
            </option>
          ))}
        </Select>
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("exch.apiKey")}>
          <TextInput value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="ReadOnlyKey_xxxxxxxxxxxx" className="font-mono" autoComplete="off" spellCheck={false} />
        </Field>
        <Field label={t("exch.apiSecret")}>
          <TextInput type="password" value={apiSecret} onChange={(e) => setApiSecret(e.target.value)} placeholder="••••••••••••••••" className="font-mono" autoComplete="off" />
        </Field>
      </div>
      {formError && <p className="text-[11px] text-rose-400">{t(formError as TranslationKey)}</p>}

      <PermissionList read={perms.read} trade={perms.trade} withdraw={perms.withdraw} touched={!!result} />

      {result && !result.ok && (
        <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/[0.07] p-2.5 text-xs text-rose-200">
          <XCircle size={14} className="mt-0.5 shrink-0" />
          {t(`exch.err.${result.error}` as TranslationKey)}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" size="sm" icon={<Link2 size={14} />} loading={busy} onClick={connect}>
          {t("exch.connect")}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setApiKey("DemoReadOnly_8f3k29dj4h2k");
            setApiSecret("DemoSecret_a8s7d6f5g4h3j2k1");
          }}
        >
          {t("exch.demo")}
        </Button>
      </div>
      <p className="text-[11px] leading-relaxed text-slate-500">{t("exch.simHint")}</p>
    </div>
  );
}

function PermissionList({ read, trade, withdraw, touched = true }: { read: boolean; trade: boolean; withdraw: boolean; touched?: boolean }) {
  const { t } = useTranslation();
  const row = (ok: boolean, label: string, bad?: boolean) => (
    <li className="flex items-center justify-between rounded-md bg-slate-900/60 px-2.5 py-1.5 text-xs">
      <span className="text-slate-300">{label}</span>
      {bad ? (
        <Badge tone="bad" icon={<XCircle size={10} />}>{t("exch.enabled")}</Badge>
      ) : ok ? (
        <Badge tone="good" icon={<CheckCircle2 size={10} />}>{t("exch.allowed")}</Badge>
      ) : (
        <Badge tone="neutral">{touched ? t("exch.disabled") : t("exch.required")}</Badge>
      )}
    </li>
  );
  return (
    <div className="rounded-lg border border-white/[0.07] p-2.5">
      <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-200">
        <ShieldCheck size={14} className={withdraw ? "text-rose-400" : "text-emerald-400"} />
        {withdraw ? t("exch.withdrawEnabled") : t("exch.withdrawDisabled")}
      </div>
      <ul className="space-y-1">
        {row(read, t("exch.perm.read"))}
        {row(false, t("exch.perm.trade"), trade)}
        {row(false, t("exch.perm.withdraw"), withdraw)}
      </ul>
    </div>
  );
}

function useConnectedNotify() {
  const { settings, updateSettings } = useAppState();
  const { t } = useTranslation();
  return {
    settings,
    updateSettings,
    notifyConnected: (name: string) => {
      void import("@/core/notifications/in-app-notification.service").then(({ notificationService }) =>
        notificationService.dispatch({ level: "success", category: "system", title: t("exch.connected"), body: t("exch.connectedBody", { name }) }),
      );
    },
  };
}
