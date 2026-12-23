"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, PanelLeftClose, PanelLeftOpen, PieChart, Radio, Settings, ShieldCheck, type LucideIcon } from "lucide-react";
import { useTranslation } from "@/i18n";
import { useAppState } from "@/context/AppStateContext";
import type { TranslationKey } from "@/types/i18n";
import { cn } from "@/lib/utils";

export const NAV_ITEMS: { href: string; key: TranslationKey; icon: LucideIcon }[] = [
  { href: "/", key: "nav.discover", icon: Compass },
  { href: "/signals", key: "nav.signals", icon: Radio },
  { href: "/portfolio", key: "nav.portfolio", icon: PieChart },
  { href: "/settings", key: "nav.settings", icon: Settings },
];

export function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" || pathname.startsWith("/traders") : pathname.startsWith(href);
}

export function Logo({ compact }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-emerald-400 to-sky-500 text-slate-950">
        <ShieldCheck size={18} strokeWidth={2.4} />
      </span>
      {!compact && (
        <span className="leading-tight">
          <span className="block text-sm font-bold tracking-tight text-slate-100">LocalCopy</span>
          <span className="block text-[10px] font-semibold uppercase tracking-[0.22em] text-emerald-400">Pro</span>
        </span>
      )}
    </div>
  );
}

export function Sidebar() {
  const { t } = useTranslation();
  const pathname = usePathname();
  const { sidebarCollapsed, toggleSidebar, role } = useAppState();

  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-white/[0.07] bg-slate-950/80 backdrop-blur transition-[width] duration-200 md:flex",
        sidebarCollapsed ? "w-[68px]" : "w-60",
      )}
    >
      <div className={cn("flex h-14 items-center border-b border-white/[0.07]", sidebarCollapsed ? "justify-center" : "px-4")}>
        <Logo compact={sidebarCollapsed} />
      </div>
      <nav className="flex-1 space-y-1 p-2.5">
        {NAV_ITEMS.map(({ href, key, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              title={t(key)}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition",
                active ? "bg-emerald-500/12 text-emerald-300 ring-1 ring-emerald-500/25" : "text-slate-400 hover:bg-white/[0.05] hover:text-slate-100",
                sidebarCollapsed && "justify-center px-0",
              )}
            >
              <Icon size={18} />
              {!sidebarCollapsed && <span>{t(key)}</span>}
            </Link>
          );
        })}
      </nav>
      <div className="space-y-2 border-t border-white/[0.07] p-2.5">
        {!sidebarCollapsed && (
          <div className="rounded-lg border border-white/[0.07] bg-slate-900/60 px-3 py-2 text-[11px] text-slate-400">
            <div className="uppercase tracking-wider text-slate-500">{t("role.current")}</div>
            <div className={cn("mt-0.5 text-sm font-semibold", role === "master" ? "text-amber-300" : "text-emerald-300")}>
              {role === "master" ? t("role.master") : t("role.follower")}
            </div>
          </div>
        )}
        <button
          onClick={toggleSidebar}
          aria-label={t("nav.collapse")}
          className={cn(
            "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-400 transition hover:bg-white/[0.05] hover:text-slate-100",
            sidebarCollapsed && "justify-center px-0",
          )}
        >
          {sidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          {!sidebarCollapsed && t("nav.collapse")}
        </button>
      </div>
    </aside>
  );
}
