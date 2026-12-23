import type { CopyBot, MirroredPosition } from "@/types/copy-trading";
import type { Signal } from "@/types/signal";

/** Async storage contract — swap for Supabase / PostgreSQL by implementing this interface. */
export interface IStorageProvider {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T): Promise<void>;
  remove(key: string): Promise<void>;
}

export class LocalStorageProvider implements IStorageProvider {
  private memory = new Map<string, string>();

  private get ls(): Storage | null {
    try {
      return typeof window !== "undefined" ? window.localStorage : null;
    } catch {
      return null;
    }
  }

  async get<T>(key: string): Promise<T | null> {
    const raw = this.ls?.getItem(key) ?? this.memory.get(key) ?? null;
    if (raw === null) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  async set<T>(key: string, value: T): Promise<void> {
    const raw = JSON.stringify(value);
    try {
      this.ls?.setItem(key, raw);
    } catch {
      this.memory.set(key, raw);
    }
  }

  async remove(key: string): Promise<void> {
    this.ls?.removeItem(key);
    this.memory.delete(key);
  }
}

export type AppRole = "follower" | "master";

export interface NotificationPrefs {
  inApp: boolean;
  telegram: boolean;
  telegramChatId: string;
  webhook: boolean;
  webhookUrl: string;
  events: { trade: boolean; breaker: boolean; signal: boolean; fee: boolean };
}

export interface ExchangeConnection {
  exchangeId: string;
  connected: boolean;
  accountId: string;
  maskedKey: string;
  connectedAt: number;
}

export interface AppSettings {
  openaiKey: string;
  notifications: NotificationPrefs;
  exchange: ExchangeConnection | null;
}

export interface PersistedState {
  wallet: number;
  copies: CopyBot[];
  mirrored: MirroredPosition[];
  signals: Signal[];
  role: AppRole;
  settings: AppSettings;
  sidebarCollapsed: boolean;
}

export const STARTING_BALANCE = 25_000;

export const DEFAULT_SETTINGS: AppSettings = {
  openaiKey: "",
  notifications: {
    inApp: true,
    telegram: false,
    telegramChatId: "",
    webhook: false,
    webhookUrl: "",
    events: { trade: true, breaker: true, signal: true, fee: true },
  },
  exchange: null,
};

const STATE_KEY = "localcopy-pro:v1:state";
const LANG_KEY = "localcopy-pro:v1:lang";

export class StorageService {
  constructor(private readonly provider: IStorageProvider = new LocalStorageProvider()) {}

  loadState(): Promise<Partial<PersistedState> | null> {
    return this.provider.get<Partial<PersistedState>>(STATE_KEY);
  }
  saveState(state: PersistedState): Promise<void> {
    return this.provider.set(STATE_KEY, state);
  }
  clearState(): Promise<void> {
    return this.provider.remove(STATE_KEY);
  }
  loadLang(): Promise<string | null> {
    return this.provider.get<string>(LANG_KEY);
  }
  saveLang(lang: string): Promise<void> {
    return this.provider.set(LANG_KEY, lang);
  }
}

export const storage = new StorageService();
