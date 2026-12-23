"use client";

import { KeyRound, TriangleAlert } from "lucide-react";
import type { TranslationKey } from "@/types/i18n";
import { useTranslation } from "@/i18n";
import { useAppState } from "@/context/AppStateContext";
import { Button } from "@/components/ui/Controls";

export function AIErrorBox({ code, message, onOffline, offlineLabel }: { code: string; message: string; onOffline?: () => void; offlineLabel?: string }) {
  const { t } = useTranslation();
  const { setSettingsOpen } = useAppState();
  const localized = t(`aierr.${code}` as TranslationKey);
  const text = localized.startsWith("aierr.") ? message : localized;
  return (
    <div className="rounded-lg border border-amber-500/30 bg-amber-500/[0.07] p-3">
      <div className="flex items-start gap-2.5">
        <TriangleAlert size={16} className="mt-0.5 shrink-0 text-amber-400" />
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold text-amber-200">{code}</div>
          <p className="mt-0.5 text-xs leading-relaxed text-amber-100/80">{text}</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {(code === "AI_KEY_MISSING" || code === "AI_KEY_INVALID") && (
              <Button size="xs" variant="outline" icon={<KeyRound size={12} />} onClick={() => setSettingsOpen(true)}>
                {t("ai.addKey")}
              </Button>
            )}
            {onOffline && (
              <Button size="xs" variant="secondary" onClick={onOffline}>
                {offlineLabel ?? t("ai.useOffline")}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
