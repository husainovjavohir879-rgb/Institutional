import type { en } from "@/i18n/en";

export type Lang = "uz" | "en" | "ru";
export type TranslationKey = keyof typeof en;
export type Dictionary = Record<TranslationKey, string>;
export type TranslateParams = Record<string, string | number>;
export type TranslateFn = (key: TranslationKey, params?: TranslateParams) => string;

export const LANGS: readonly Lang[] = ["uz", "en", "ru"] as const;
export const DEFAULT_LANG: Lang = "uz";
export type LocalizedText = Record<Lang, string>;
