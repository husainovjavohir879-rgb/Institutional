"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Sidebar, NAV_ITEMS, isActive } from "./Sidebar";
import { TopTickerBar } from "./TopTickerBar";
import { NotificationToasts } from "./NotificationToasts";
import { SettingsModal } from "./SettingsModal";
import { useTranslation } from "@/i18n";
import { cn } from "@/lib/utils";

export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const pathname = usePathname();
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopTickerBar />
        <main className="mx-auto w-full max-w-[1500px] flex-1 px-3 pb-28 pt-4 md:px-6 md:pb-10 md:pt-6">{children}</main>
        <footer className="hidden border-t border-white/[0.06] px-6 py-4 text-center text-[11px] text-slate-600 md:block">{t("footer.disclaimer")}</footer>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-white/10 bg-slate-950/95 backdrop-blur md:hidden">
        {NAV_ITEMS.map(({ href, key, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={cn("flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium", isActive(pathname, href) ? "text-emerald-300" : "text-slate-500")}
          >
            <Icon size={18} />
            {t(key)}
          </Link>
        ))}
      </nav>
      <NotificationToasts />
      <SettingsModal />
    </div>
  );
}
