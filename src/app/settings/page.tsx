"use client";

import { Bell, Cable, Database, KeyRound, Puzzle, RotateCcw, Settings as SettingsIcon } from "lucide-react";
import { GlassCard, SectionTitle } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Controls";
import { Badge } from "@/components/ui/Badge";
import { ApiKeyManager } from "@/components/features/settings/ApiKeyManager";
import { ExchangeConnector } from "@/components/features/settings/ExchangeConnector";
import { NotificationPrefsPanel } from "@/components/features/settings/NotificationPrefsPanel";
import { useTranslation } from "@/i18n";
import { useAppState } from "@/context/AppStateContext";

export default function SettingsPage() {
  const { t } = useTranslation();
  const { resetDemo } = useAppState();

  const plugins = [
    { name: "IExchangeAdapter", file: "src/core/adapters/", impl: "MockVerifiedExchangeAdapter", next: "Binance · Bybit · OKX · MetaTrader" },
    { name: "INotificationChannel", file: "src/core/notifications/", impl: "InAppChannel", next: "Telegram Bot API · Webhooks" },
    { name: "IStorageProvider", file: "src/services/storage.service.ts", impl: "LocalStorageProvider", next: "Supabase · PostgreSQL" },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-slate-50 md:text-2xl">
          <SettingsIcon className="text-emerald-400" size={22} /> {t("settings.title")}
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-400">{t("settings.subtitle")}</p>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <GlassCard>
          <SectionTitle right={<KeyRound size={14} className="text-amber-400" />}>{t("settings.byok")}</SectionTitle>
          <ApiKeyManager />
        </GlassCard>
        <GlassCard>
          <SectionTitle right={<Cable size={14} className="text-sky-400" />}>{t("exch.title")}</SectionTitle>
          <ExchangeConnector />
        </GlassCard>
        <GlassCard>
          <SectionTitle right={<Bell size={14} className="text-emerald-400" />}>{t("settings.notifications")}</SectionTitle>
          <NotificationPrefsPanel />
        </GlassCard>
        <div className="space-y-5">
          <GlassCard>
            <SectionTitle right={<Puzzle size={14} className="text-violet-400" />}>{t("settings.plugins")}</SectionTitle>
            <ul className="space-y-2.5">
              {plugins.map((p) => (
                <li key={p.name} className="rounded-lg border border-white/[0.07] bg-slate-900/60 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <code className="text-xs font-semibold text-sky-300">{p.name}</code>
                    <Badge tone="good">{p.impl}</Badge>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">{p.file}</div>
                  <div className="mt-0.5 text-[11px] text-slate-400">{t("settings.pluginNext")}: {p.next}</div>
                </li>
              ))}
            </ul>
          </GlassCard>
          <GlassCard>
            <SectionTitle right={<Database size={14} className="text-rose-400" />}>{t("settings.data")}</SectionTitle>
            <p className="mb-3 text-xs leading-relaxed text-slate-400">{t("settings.dataHint")}</p>
            <Button variant="danger" size="sm" icon={<RotateCcw size={13} />} onClick={resetDemo}>{t("settings.reset")}</Button>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
