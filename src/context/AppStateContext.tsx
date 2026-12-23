"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { CopyBot, CopyConfig, CopyEvent, MirroredPosition } from "@/types/copy-trading";
import type { PublishSignalInput, Signal } from "@/types/signal";
import type { TranslateFn } from "@/types/i18n";
import { buildSeedSignals, getTraderById } from "@/data/seed-traders";
import {
  DEFAULT_SETTINGS,
  STARTING_BALANCE,
  storage,
  type AppRole,
  type AppSettings,
  type PersistedState,
} from "@/services/storage.service";
import { createCopyBot, settleAndClose, summarizeBot, tickCopyBot } from "@/services/copy-engine.service";
import {
  advanceSignals,
  computeMasterStats,
  publishSignal as buildSignal,
  signalExitPrice,
  type MasterStats,
} from "@/services/signal.service";
import { notificationService } from "@/core/notifications/in-app-notification.service";
import type { AppNotification, NotificationCategory, NotificationLevel } from "@/core/notifications/notification.interface";
import { calcPositionPnl, fmtPrice, fmtUsd, uid } from "@/lib/utils";
import { useTranslation } from "@/i18n";

export interface ActivityItem {
  id: string;
  ts: number;
  tone: "good" | "warn" | "bad" | "info";
  text: string;
}

interface AppStateValue extends PersistedState {
  hydrated: boolean;
  notifications: AppNotification[];
  toasts: AppNotification[];
  activity: ActivityItem[];
  masterStats: MasterStats;
  settingsOpen: boolean;
  setSettingsOpen: (v: boolean) => void;
  dismissToast: (id: string) => void;
  markNotificationsRead: () => void;
  clearNotifications: () => void;
  setRole: (r: AppRole) => void;
  toggleSidebar: () => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  startCopy: (config: CopyConfig) => { ok: boolean; id?: string };
  pauseCopy: (id: string) => void;
  resumeCopy: (id: string) => void;
  closeCopy: (id: string) => void;
  runTick: (opts?: { shockPct?: number }) => void;
  publishUserSignal: (input: PublishSignalInput) => Signal | null;
  advanceSignalSim: () => void;
  mirrorSignal: (signalId: string, marginUsd: number, leverage: number) => { ok: boolean };
  closeMirrored: (id: string) => void;
  resetDemo: () => void;
}

const AppStateContext = createContext<AppStateValue | null>(null);

function initialState(): PersistedState {
  return {
    wallet: STARTING_BALANCE,
    copies: [],
    mirrored: [],
    signals: buildSeedSignals(),
    role: "follower",
    settings: DEFAULT_SETTINGS,
    sidebarCollapsed: false,
  };
}

const REASON_KEY = {
  tp: "evt.reason.tp",
  sl: "evt.reason.sl",
  manual: "evt.reason.manual",
  breaker: "evt.reason.breaker",
  liquidation: "evt.reason.liquidation",
  tp_lock: "evt.reason.tp_lock",
  cycle: "evt.reason.cycle",
} as const;

export function describeEvent(e: CopyEvent, t: TranslateFn): { tone: ActivityItem["tone"]; text: string } {
  const sym = e.symbol ?? "";
  switch (e.kind) {
    case "open":
      return { tone: "info", text: t("evt.open", { trader: e.traderName, symbol: sym, dir: e.text ?? "", margin: fmtUsd(e.amount ?? 0) }) };
    case "close": {
      const reason = REASON_KEY[(e.text ?? "manual") as keyof typeof REASON_KEY];
      const pnl = e.amount ?? 0;
      return {
        tone: pnl >= 0 ? "good" : "warn",
        text: t("evt.close", { trader: e.traderName, symbol: sym, pnl: fmtUsd(pnl, { sign: true }), reason: reason ? t(reason) : "" }),
      };
    }
    case "liquidation":
      return { tone: "bad", text: t("evt.liquidation", { trader: e.traderName, symbol: sym, pnl: fmtUsd(e.amount ?? 0, { sign: true }) }) };
    case "breaker":
      return { tone: "bad", text: t("evt.breaker", { trader: e.traderName, dd: (e.amount ?? 0).toFixed(1) }) };
    case "tp_lock":
      return { tone: "good", text: t("evt.tpLock", { trader: e.traderName, roi: (e.amount ?? 0).toFixed(1) }) };
    case "slippage_reject":
      return { tone: "warn", text: t("evt.slippage", { trader: e.traderName, symbol: sym, slip: (e.amount ?? 0).toFixed(2) }) };
    case "fee":
      return { tone: "info", text: t("evt.fee", { trader: e.traderName, fee: fmtUsd(e.amount ?? 0) }) };
    case "no_funds":
      return { tone: "warn", text: t("evt.noFunds", { trader: e.traderName, symbol: sym }) };
  }
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);

  const [state, setState] = useState<PersistedState>(initialState);
  const ref = useRef<PersistedState>(state);
  const [hydrated, setHydrated] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [toasts, setToasts] = useState<AppNotification[]>([]);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const commit = useCallback((next: PersistedState) => {
    ref.current = next;
    setState(next);
  }, []);

  /* ----------------------------- hydrate & persist --------------------------- */
  useEffect(() => {
    let cancelled = false;
    void storage.loadState().then((saved) => {
      if (cancelled) return;
      if (saved) {
        const base = initialState();
        const merged: PersistedState = {
          ...base,
          ...saved,
          settings: {
            ...DEFAULT_SETTINGS,
            ...(saved.settings ?? {}),
            notifications: {
              ...DEFAULT_SETTINGS.notifications,
              ...(saved.settings?.notifications ?? {}),
              events: { ...DEFAULT_SETTINGS.notifications.events, ...(saved.settings?.notifications?.events ?? {}) },
            },
          },
          signals: saved.signals && saved.signals.length ? saved.signals : base.signals,
        };
        commit(merged);
      }
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, [commit]);

  useEffect(() => {
    if (!hydrated) return;
    const id = setTimeout(() => void storage.saveState(state), 250);
    return () => clearTimeout(id);
  }, [state, hydrated]);

  /* ------------------------------- notifications ----------------------------- */
  useEffect(() => {
    return notificationService.subscribe((items, latest) => {
      setNotifications(items);
      if (latest) {
        setToasts((prev) => [latest, ...prev].slice(0, 4));
        setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== latest.id)), 6000);
      }
    });
  }, []);

  const notify = useCallback((level: NotificationLevel, category: NotificationCategory, title: string, body: string) => {
    const prefs = ref.current.settings.notifications;
    if (!prefs.inApp) return;
    if (category !== "system" && !prefs.events[category]) return;
    notificationService.dispatch({ level, category, title, body });
  }, []);

  const pushActivity = useCallback((items: Omit<ActivityItem, "id" | "ts">[]) => {
    if (!items.length) return;
    const ts = Date.now();
    setActivity((prev) => [...items.map((i) => ({ ...i, id: uid("act"), ts })).reverse(), ...prev].slice(0, 80));
  }, []);

  /* ---------------------------------- actions -------------------------------- */
  const setRole = useCallback((role: AppRole) => commit({ ...ref.current, role }), [commit]);
  const toggleSidebar = useCallback(() => commit({ ...ref.current, sidebarCollapsed: !ref.current.sidebarCollapsed }), [commit]);
  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => commit({ ...ref.current, settings: { ...ref.current.settings, ...patch } }),
    [commit],
  );

  const startCopy = useCallback(
    (config: CopyConfig) => {
      const cur = ref.current;
      const trader = getTraderById(config.traderId);
      if (!trader || config.allocation > cur.wallet) return { ok: false };
      const bot = createCopyBot(config, trader);
      commit({ ...cur, wallet: cur.wallet - config.allocation, copies: [bot, ...cur.copies] });
      notify("success", "trade", tRef.current("ntf.copyStarted"), tRef.current("ntf.copyStartedBody", { trader: trader.name, amount: fmtUsd(config.allocation) }));
      pushActivity([{ tone: "good", text: tRef.current("ntf.copyStartedBody", { trader: trader.name, amount: fmtUsd(config.allocation) }) }]);
      return { ok: true, id: bot.id };
    },
    [commit, notify, pushActivity],
  );

  const setBotStatus = useCallback(
    (id: string, from: CopyBot["status"], to: CopyBot["status"]) => {
      const cur = ref.current;
      commit({ ...cur, copies: cur.copies.map((c) => (c.id === id && c.status === from ? { ...c, status: to } : c)) });
    },
    [commit],
  );
  const pauseCopy = useCallback((id: string) => setBotStatus(id, "active", "paused"), [setBotStatus]);
  const resumeCopy = useCallback((id: string) => setBotStatus(id, "paused", "active"), [setBotStatus]);

  const closeCopy = useCallback(
    (id: string) => {
      const cur = ref.current;
      const bot = cur.copies.find((c) => c.id === id);
      if (!bot || bot.status === "closed") return;
      const res = settleAndClose(bot);
      commit({ ...cur, wallet: cur.wallet + res.payout, copies: cur.copies.map((c) => (c.id === id ? res.bot : c)) });
      const feeEvt = res.events.find((e) => e.kind === "fee");
      notify("info", "trade", tRef.current("ntf.copyClosed"), tRef.current("ntf.copyClosedBody", { trader: bot.traderName, amount: fmtUsd(res.payout) }));
      pushActivity([
        { tone: "info", text: tRef.current("ntf.copyClosedBody", { trader: bot.traderName, amount: fmtUsd(res.payout) }) },
        ...(feeEvt ? [describeEvent(feeEvt, tRef.current)] : []),
      ]);
    },
    [commit, notify, pushActivity],
  );

  const runTick = useCallback(
    (opts?: { shockPct?: number }) => {
      const cur = ref.current;
      const all: CopyEvent[] = [];
      const copies = cur.copies.map((bot) => {
        const trader = getTraderById(bot.traderId);
        if (!trader || bot.status !== "active") return bot;
        const res = tickCopyBot(bot, trader, Math.random, { shockPct: opts?.shockPct });
        all.push(...res.events);
        return res.bot;
      });
      commit({ ...cur, copies });
      const tt = tRef.current;
      pushActivity(all.map((e) => describeEvent(e, tt)));
      // Important events -> notifications; trade flow aggregated to avoid spam
      for (const e of all) {
        if (e.kind === "breaker") notify("danger", "breaker", tt("ntf.breaker"), describeEvent(e, tt).text);
        else if (e.kind === "liquidation") notify("danger", "trade", tt("ntf.liquidation"), describeEvent(e, tt).text);
        else if (e.kind === "tp_lock") notify("success", "trade", tt("ntf.tpLock"), describeEvent(e, tt).text);
        else if (e.kind === "fee") notify("info", "fee", tt("ntf.fee"), describeEvent(e, tt).text);
      }
      const opened = all.filter((e) => e.kind === "open").length;
      const closed = all.filter((e) => e.kind === "close").length;
      if (opened || closed) notify("info", "trade", tt("ntf.cycle"), tt("ntf.cycleBody", { opened, closed }));
    },
    [commit, notify, pushActivity],
  );

  const settleMirrored = useCallback((mirrored: MirroredPosition[], signals: Signal[], wallet: number) => {
    let w = wallet;
    const next = mirrored.map((m) => {
      if (m.status !== "open") return m;
      const sig = signals.find((s) => s.id === m.signalId);
      if (!sig || sig.status === "ACTIVE") return m;
      const exit = signalExitPrice(sig);
      const pnl = calcPositionPnl(m.direction, m.entryPrice, exit, m.marginUsd, m.leverage);
      w += m.marginUsd + pnl;
      return { ...m, status: "closed" as const, exitPrice: exit, pnlUsd: pnl, closedAt: Date.now() };
    });
    return { mirrored: next, wallet: w };
  }, []);

  const advanceSignalSim = useCallback(() => {
    const cur = ref.current;
    const { signals, events } = advanceSignals(cur.signals);
    const settled = settleMirrored(cur.mirrored, signals, cur.wallet);
    commit({ ...cur, signals, mirrored: settled.mirrored, wallet: settled.wallet });
    const tt = tRef.current;
    for (const e of events) {
      const p = { symbol: e.signal.symbol, trader: e.signal.traderName, level: e.level };
      if (e.kind === "sl") notify("danger", "signal", tt("ntf.sl"), tt("ntf.slBody", p));
      else if (e.kind === "tp_final") notify("success", "signal", tt("ntf.tpFinal"), tt("ntf.tpFinalBody", p));
      else notify("success", "signal", tt("ntf.tp"), tt("ntf.tpBody", p));
    }
  }, [commit, notify, settleMirrored]);

  const publishUserSignal = useCallback(
    (input: PublishSignalInput) => {
      const cur = ref.current;
      const conn = cur.settings.exchange;
      if (!conn?.connected) return null;
      const sig = buildSignal(input, { traderId: "me", traderName: tRef.current("master.you"), verified: true });
      const next = { ...cur, signals: [sig, ...cur.signals] };
      commit(next);
      const stats = computeMasterStats(next.signals.filter((s) => s.source === "user"));
      notify("success", "signal", tRef.current("ntf.published"), tRef.current("ntf.publishedBody", { symbol: sig.symbol, count: stats.copiers }));
      return sig;
    },
    [commit, notify],
  );

  const mirrorSignal = useCallback(
    (signalId: string, marginUsd: number, leverage: number) => {
      const cur = ref.current;
      const sig = cur.signals.find((s) => s.id === signalId);
      if (!sig || sig.status !== "ACTIVE" || marginUsd <= 0 || marginUsd > cur.wallet) return { ok: false };
      const pos: MirroredPosition = {
        id: uid("mir"), signalId, symbol: sig.symbol, direction: sig.direction, entryPrice: sig.currentPrice,
        marginUsd, leverage, openedAt: Date.now(), status: "open",
      };
      commit({ ...cur, wallet: cur.wallet - marginUsd, mirrored: [pos, ...cur.mirrored] });
      notify("success", "trade", tRef.current("ntf.mirrored"), tRef.current("ntf.mirroredBody", { symbol: sig.symbol, margin: fmtUsd(marginUsd), price: fmtPrice(sig.currentPrice) }));
      return { ok: true };
    },
    [commit, notify],
  );

  const closeMirrored = useCallback(
    (id: string) => {
      const cur = ref.current;
      const m = cur.mirrored.find((x) => x.id === id);
      if (!m || m.status !== "open") return;
      const sig = cur.signals.find((s) => s.id === m.signalId);
      const exit = sig ? sig.currentPrice : m.entryPrice;
      const pnl = calcPositionPnl(m.direction, m.entryPrice, exit, m.marginUsd, m.leverage);
      commit({
        ...cur,
        wallet: cur.wallet + m.marginUsd + pnl,
        mirrored: cur.mirrored.map((x) => (x.id === id ? { ...x, status: "closed", exitPrice: exit, pnlUsd: pnl, closedAt: Date.now() } : x)),
      });
    },
    [commit],
  );

  const resetDemo = useCallback(() => {
    const fresh = initialState();
    const cur = ref.current;
    commit({ ...fresh, settings: cur.settings, role: cur.role, sidebarCollapsed: cur.sidebarCollapsed });
    setActivity([]);
    notificationService.clear();
    notify("info", "system", tRef.current("ntf.reset"), tRef.current("ntf.resetBody", { amount: fmtUsd(STARTING_BALANCE) }));
  }, [commit, notify]);

  const masterStats = useMemo(() => computeMasterStats(state.signals.filter((s) => s.source === "user")), [state.signals]);

  const value: AppStateValue = {
    ...state,
    hydrated,
    notifications,
    toasts,
    activity,
    masterStats,
    settingsOpen,
    setSettingsOpen,
    dismissToast: (id) => setToasts((p) => p.filter((x) => x.id !== id)),
    markNotificationsRead: () => notificationService.markAllRead(),
    clearNotifications: () => notificationService.clear(),
    setRole,
    toggleSidebar,
    updateSettings,
    startCopy,
    pauseCopy,
    resumeCopy,
    closeCopy,
    runTick,
    publishUserSignal,
    advanceSignalSim,
    mirrorSignal,
    closeMirrored,
    resetDemo,
  };

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppStateValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error("useAppState must be used inside <AppStateProvider>");
  return ctx;
}

/** Wallet-level aggregates used by the topbar and portfolio. */
export function useWalletTotals() {
  const { wallet, copies, mirrored, signals } = useAppState();
  return useMemo(() => {
    const live = copies.filter((c) => c.status !== "closed");
    const copyEquity = live.reduce((a, c) => a + summarizeBot(c).equity, 0);
    const mirroredOpen = mirrored.filter((m) => m.status === "open");
    const mirroredValue = mirroredOpen.reduce((a, m) => {
      const sig = signals.find((s) => s.id === m.signalId);
      const price = sig?.currentPrice ?? m.entryPrice;
      return a + m.marginUsd + calcPositionPnl(m.direction, m.entryPrice, price, m.marginUsd, m.leverage);
    }, 0);
    return { wallet, copyEquity, mirroredValue, total: wallet + copyEquity + mirroredValue };
  }, [wallet, copies, mirrored, signals]);
}
