"use client";

import { Bell, Send, Webhook } from "lucide-react";
import { Field, TextInput, Toggle } from "@/components/ui/Controls";
import { Badge } from "@/components/ui/Badge";
import { useTranslation } from "@/i18n";
import { useAppState } from "@/context/AppStateContext";
import type { NotificationPrefs } from "@/services/storage.service";

export function NotificationPrefsPanel() {
  const { t } = useTranslation();
  const { settings, updateSettings } = useAppState();
  const n = settings.notifications;
  const set = (patch: Partial<NotificationPrefs>) => updateSettings({ notifications: { ...n, ...patch } });

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm text-slate-200"><Bell size={15} className="text-emerald-400" /> {t("npref.inApp")}</span>
          <Toggle checked={n.inApp} onChange={(v) => set({ inApp: v })} />
        </div>
        <div className="grid gap-2 rounded-lg border border-white/[0.07] bg-slate-900/50 p-3 sm:grid-cols-2">
          {(["trade", "breaker", "signal", "fee"] as const).map((k) => (
            <Toggle key={k} checked={n.events[k]} onChange={(v) => set({ events: { ...n.events, [k]: v } })} label={t(`npref.event.${k}` as const)} />
          ))}
        </div>
      </div>

      <div className="space-y-3 opacity-90">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm text-slate-200"><Send size={15} className="text-sky-400" /> Telegram Bot <Badge tone="violet">{t("npref.plugin")}</Badge></span>
          <Toggle checked={n.telegram} onChange={(v) => set({ telegram: v })} />
        </div>
        <Field label={t("npref.chatId")} hint={t("npref.pluginHint")}>
          <TextInput value={n.telegramChatId} onChange={(e) => set({ telegramChatId: e.target.value })} placeholder="-1001234567890" />
        </Field>
      </div>

      <div className="space-y-3 opacity-90">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm text-slate-200"><Webhook size={15} className="text-violet-400" /> Webhook <Badge tone="violet">{t("npref.plugin")}</Badge></span>
          <Toggle checked={n.webhook} onChange={(v) => set({ webhook: v })} />
        </div>
        <Field label={t("npref.webhookUrl")} hint={t("npref.pluginHint")}>
          <TextInput value={n.webhookUrl} onChange={(e) => set({ webhookUrl: e.target.value })} placeholder="https://example.com/hooks/localcopy" />
        </Field>
      </div>
    </div>
  );
}
