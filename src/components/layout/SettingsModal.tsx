"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Drawer } from "@/components/ui/Drawer";
import { useAppState } from "@/context/AppStateContext";
import { useTranslation } from "@/i18n";
import { ApiKeyManager } from "@/components/features/settings/ApiKeyManager";

/** Quick Settings & API Key drawer (BYOK) available from the top bar on every page. */
export function SettingsModal() {
  const { t } = useTranslation();
  const { settingsOpen, setSettingsOpen } = useAppState();
  return (
    <Drawer open={settingsOpen} onClose={() => setSettingsOpen(false)} title={t("settings.quickTitle")}>
      <ApiKeyManager />
      <Link
        href="/settings"
        onClick={() => setSettingsOpen(false)}
        className="mt-6 flex items-center justify-between rounded-lg border border-white/10 bg-slate-900/70 px-4 py-3 text-sm text-slate-200 transition hover:border-emerald-500/40"
      >
        {t("settings.openFull")}
        <ArrowRight size={16} />
      </Link>
    </Drawer>
  );
}
