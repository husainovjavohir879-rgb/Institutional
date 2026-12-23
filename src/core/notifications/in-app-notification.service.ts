import type {
  AppNotification,
  INotificationChannel,
  INotificationService,
  NotificationInput,
} from "./notification.interface";
import { uid } from "@/lib/utils";

type Listener = (items: AppNotification[], latest?: AppNotification) => void;

/** In-app toast + feed channel. Always enabled. */
export class InAppChannel implements INotificationChannel {
  readonly id = "in-app";
  constructor(private readonly sink: (n: AppNotification) => void) {}
  isEnabled(): boolean {
    return true;
  }
  async send(n: AppNotification): Promise<void> {
    this.sink(n);
  }
}

export class InAppNotificationService implements INotificationService {
  private items: AppNotification[] = [];
  private listeners = new Set<Listener>();
  private channels: INotificationChannel[] = [];

  constructor(private readonly max = 100) {
    this.registerChannel(new InAppChannel((n) => this.push(n)));
  }

  registerChannel(channel: INotificationChannel): void {
    this.channels = [...this.channels.filter((c) => c.id !== channel.id), channel];
  }

  dispatch(input: NotificationInput): AppNotification {
    const n: AppNotification = { ...input, id: uid("ntf"), ts: Date.now(), read: false };
    for (const ch of this.channels) {
      if (ch.isEnabled()) void ch.send(n).catch(() => undefined);
    }
    return n;
  }

  private push(n: AppNotification) {
    this.items = [n, ...this.items].slice(0, this.max);
    this.listeners.forEach((l) => l(this.items, n));
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  list(): AppNotification[] {
    return this.items;
  }

  markAllRead(): void {
    this.items = this.items.map((i) => ({ ...i, read: true }));
    this.listeners.forEach((l) => l(this.items));
  }

  clear(): void {
    this.items = [];
    this.listeners.forEach((l) => l(this.items));
  }
}

export const notificationService = new InAppNotificationService();
