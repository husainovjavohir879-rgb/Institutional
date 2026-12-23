"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, KeyRound, Trash2, Wallet } from "lucide-react";
import { SYMBOLS, TICKER_SYMBOLS, marketFeed } from "@/lib/market";
import { cn, fmtPrice, fmtUsd, fmtPct } from "@/lib/utils";
import { useTranslation } from "@/i18n";
import { useAppState, useWalletTotals } from "@/context/AppStateContext";
import { LANGS, type Lang } from "@/types/i18n";
import { Logo } from "./Sidebar";

function useLivePrices() {
  const [prices, setPrices] = useState<Record<string, number>>(() => Object.fromEntries(Object.values(SYMBOLS).map((s) => [s.symbol, s.base])));
  useEffect(() => marketFeed.subscribe(setPrices), []);
  return prices;
}

function TickerStrip() {
  const prices = useLivePrices();
  const items = TICKER_SYMBOLS.map((sym) => {
    const p = prices[sym];
    const o = marketFeed.openPrice(sym);
    return { sym, p, chg: ((p - o) / o) * 100 };
  });
  const row = (suffix: string) =>
    items.map((it) => (
      <span key={it.sym + suffix} className="flex items-center gap-2 px-5 font-mono-num text-xs">
        <span className="font-semibold text-slate-300">{it.sym}</span>
        <span className="text-slate-100">{fmtPrice(it.p)}</span>
        <span className={it.chg >= 0 ? "text-emerald-400" : "text-rose-400"}>
          {it.chg >= 0 ? "▲" : "▼"} {fmtPct(Math.abs(it.chg), 3)}
        </span>
      </span>
    ));
  return (
    <div className="ticker-wrap overflow-hidden border-b border-white/[0.06] bg-black/40" aria-label="Market ticker">
      <div className="ticker-track flex py-1.5">
        {row("a")}
        {row("b")}
      </div>
    </div>
  );
}

export function RoleSwitcher() {
  const { t } = useTranslation();
  const { role, setRole } = useAppState();
  return (
    <div className="inline-flex rounded-lg border border-white/10 bg-slate-900/80 p-0.5" role="group" aria-label={t("role.current")}>
      {(["follower", "master"] as const).map((r) => (
        <button
          key={r}
          onClick={() => setRole(r)}
          className={cn(
            "rounded-md px-2.5 py-1 text-[11px] font-semibold transition",
            role === r ? (r === "master" ? "bg-amber-400 text-slate-950" : "bg-emerald-500 text-slate-950") : "text-slate-400 hover:text-white",
          )}
        >
          {r === "master" ? t("role.master") : t("role.follower")}
        </button>
      ))}
    </div>
  );
}

export function LangSwitcher() {
  const { lang, setLang } = useTranslation();
  return (
    <div className="inline-flex rounded-lg border border-white/10 bg-slate-900/80 p-0.5" role="group" aria-label="Language">
      {LANGS.map((l: Lang) => (
        <button
          key={l}
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          className={cn("rounded-md px-2 py-1 text-[11px] font-bold uppercase transition", lang === l ? "bg-sky-500 text-slate-950" : "text-slate-400 hover:text-white")}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

function NotificationBell() {
  const { t } = useTranslation();
  const { notifications, markNotificationsRead, clearNotifications } = useAppState();
  const [open, setOpen] = useState(false);
  const unread = notifications.filter((n) => !n.read).length;
  return (
    <div className="relative">
      <button
        onClick={() => {
          setOpen((o) => !o);
          if (!open) markNotificationsRead();
        }}
        aria-label={t("ntf.feed")}
        className="relative rounded-lg border border-white/10 bg-slate-900/80 p-2 text-slate-300 transition hover:text-white"
      >
        <Bell size={16} />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">{unread > 9 ? "9+" : unread}</span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full z-50 mt-2 w-[min(92vw,360px)] rounded-xl border border-white/10 bg-slate-950 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/[0.07] px-3 py-2">
              <span className="text-xs font-semibold text-slate-200">{t("ntf.feed")}</span>
              <button onClick={clearNotifications} className="flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-200">
                <Trash2 size={12} /> {t("ntf.clear")}
              </button>
            </div>
            <ul className="max-h-80 divide-y divide-white/[0.05] overflow-y-auto">
              {notifications.length === 0 && (
                <li className="flex flex-col items-center gap-1 px-4 py-8 text-xs text-slate-500">
                  <CheckCheck size={18} />
                  {t("ntf.empty")}
                </li>
              )}
              {notifications.map((n) => (
                <li key={n.id} className="px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className={cn("h-1.5 w-1.5 rounded-full", n.level === "danger" ? "bg-rose-400" : n.level === "warning" ? "bg-amber-400" : n.level === "success" ? "bg-emerald-400" : "bg-sky-400")} />
                    <span className="text-xs font-semibold text-slate-200">{n.title}</span>
                  </div>
                  <p className="mt-0.5 pl-3.5 text-[11px] leading-snug text-slate-400">{n.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}

export function TopTickerBar() {
  const { t } = useTranslation();
  const { settings, setSettingsOpen, hydrated } = useAppState();
  const totals = useWalletTotals();
  const hasKey = settings.openaiKey.length > 0;

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-slate-950/85 backdrop-blur-md">
      <TickerStrip />
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-2 md:px-6">
        <div className="md:hidden">
          <Logo />
        </div>
        <div className="hidden items-center gap-2 text-xs text-slate-400 md:flex">
          <span className="live-dot h-2 w-2 rounded-full bg-emerald-400" />
          {t("top.live")}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/portfolio"
            className="flex items-center gap-2 rounded-lg border border-white/10 bg-slate-900/80 px-2.5 py-1.5 transition hover:border-emerald-500/40"
            title={t("top.wallet")}
          >
            <Wallet size={14} className="text-emerald-400" />
            <span className="leading-none">
              <span className="block text-[9px] uppercase tracking-wider text-slate-500">{t("top.virtualWallet")}</span>
              <span className="font-mono-num text-xs font-semibold text-slate-100" suppressHydrationWarning>
                {hydrated ? fmtUsd(totals.wallet) : fmtUsd(25000)}
              </span>
            </span>
          </Link>
          <RoleSwitcher />
          <LangSwitcher />
          <button
            onClick={() => setSettingsOpen(true)}
            className={cn(
              "flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition",
              hasKey ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" : "border-amber-500/40 bg-amber-500/10 text-amber-300",
            )}
          >
            <KeyRound size={13} />
            {hasKey ? t("top.keyOk") : t("top.keyMissing")}
          </button>
          <NotificationBell />
        </div>
      </div>
    </header>
  );
}
