export type NotificationLevel = "info" | "success" | "warning" | "danger";
export type NotificationCategory = "trade" | "breaker" | "signal" | "fee" | "system";

export interface AppNotification {
  id: string;
  level: NotificationLevel;
  category: NotificationCategory;
  title: string;
  body: string;
  ts: number;
  read: boolean;
}

export type NotificationInput = Omit<AppNotification, "id" | "ts" | "read">;

/** Delivery channel: in-app feed today; Telegram Bot API / webhook tomorrow. */
export interface INotificationChannel {
  readonly id: string;
  isEnabled(): boolean;
  send(n: AppNotification): Promise<void>;
}

export interface INotificationService {
  registerChannel(channel: INotificationChannel): void;
  dispatch(input: NotificationInput): AppNotification;
  subscribe(listener: (items: AppNotification[], latest?: AppNotification) => void): () => void;
  list(): AppNotification[];
  markAllRead(): void;
  clear(): void;
}
