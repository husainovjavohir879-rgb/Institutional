"use client";

import { useState } from "react";
import { CheckCircle2, Eye, EyeOff, KeyRound, Lock, Trash2, XCircle } from "lucide-react";
import { Button, Field, TextInput } from "@/components/ui/Controls";
import { Badge } from "@/components/ui/Badge";
import { useTranslation } from "@/i18n";
import { useAppState } from "@/context/AppStateContext";
import { openAIKeySchema } from "@/lib/validators";
import { maskKey } from "@/lib/utils";
import type { TranslationKey } from "@/types/i18n";

/** BYOK manager: enter, mask, test and save an OpenAI key in localStorage (never sent anywhere except our AI routes). */
export function ApiKeyManager() {
  const { t, lang } = useTranslation();
  const { settings, updateSettings } = useAppState();
  const saved = settings.openaiKey;
  const [draft, setDraft] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const formatOk = openAIKeySchema.safeParse(draft.trim()).success;

  const test = async (key: string) => {
    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch("/api/ai/test-key", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(key ? { "x-openai-key": key } : {}) },
        body: JSON.stringify({ lang }),
      });
      const json = (await res.json()) as { ok: boolean; keySource?: string; error?: { code: string; message: string } };
      if (json.ok) setStatus({ ok: true, text: json.keySource === "env" ? t("key.testOkEnv") : t("key.testOk") });
      else {
        const localized = t(`aierr.${json.error?.code}` as TranslationKey);
        setStatus({ ok: false, text: localized.startsWith("aierr.") ? (json.error?.message ?? "") : localized });
      }
    } catch {
      setStatus({ ok: false, text: t("aierr.NETWORK") });
    }
    setBusy(false);
  };

  const save = () => {
    updateSettings({ openaiKey: draft.trim() });
    setDraft("");
    setShow(false);
    setStatus({ ok: true, text: t("key.saved") });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-lg border border-white/[0.07] bg-slate-900/60 p-3">
        <Lock size={16} className="mt-0.5 shrink-0 text-emerald-400" />
        <p className="text-xs leading-relaxed text-slate-400">{t("key.privacy")}</p>
      </div>

      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-sm font-semibold text-slate-100">
          <KeyRound size={15} className="text-amber-400" /> OpenAI API Key
        </span>
        {saved ? <Badge tone="good">{t("key.configured")}</Badge> : <Badge tone="warn">{t("key.notConfigured")}</Badge>}
      </div>

      {saved ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-lg border border-white/10 bg-slate-900/80 px-3 py-2.5">
            <code className="font-mono-num text-sm text-slate-300">{maskKey(saved)}</code>
            <Button size="xs" variant="ghost" icon={<Trash2 size={12} />} onClick={() => { updateSettings({ openaiKey: "" }); setStatus(null); }}>
              {t("key.remove")}
            </Button>
          </div>
          <Button size="sm" variant="outline" loading={busy} onClick={() => test(saved)}>
            {t("key.test")}
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <Field label={t("key.label")} hint={t("key.hint")} error={draft && !formatOk ? t("err.openaiKeyFormat") : undefined}>
            <div className="relative">
              <TextInput
                type={show ? "text" : "password"}
                autoComplete="off"
                spellCheck={false}
                placeholder="sk-..."
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                className="pr-10 font-mono"
              />
              <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200" aria-label="toggle">
                {show ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </Field>
          <div className="flex gap-2">
            <Button size="sm" variant="primary" disabled={!formatOk} onClick={save}>
              {t("key.save")}
            </Button>
            <Button size="sm" variant="outline" loading={busy} disabled={!draft.trim()} onClick={() => test(draft.trim())}>
              {t("key.test")}
            </Button>
          </div>
        </div>
      )}
      {!saved && (
        <Button size="xs" variant="ghost" loading={busy} onClick={() => test("")}>
          {t("key.testEnv")}
        </Button>
      )}
      {status && (
        <div className={`flex items-start gap-2 rounded-lg border p-2.5 text-xs ${status.ok ? "border-emerald-500/30 bg-emerald-500/[0.07] text-emerald-200" : "border-rose-500/30 bg-rose-500/[0.07] text-rose-200"}`}>
          {status.ok ? <CheckCircle2 size={14} className="mt-0.5 shrink-0" /> : <XCircle size={14} className="mt-0.5 shrink-0" />}
          {status.text}
        </div>
      )}
      <p className="text-[11px] leading-relaxed text-slate-500">{t("key.fallback")}</p>
    </div>
  );
}
