"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { DEFAULT_LANG, LANGS, type Dictionary, type Lang, type TranslateFn, type TranslateParams } from "@/types/i18n";
import { en } from "./en";
import { uz } from "./uz";
import { ru } from "./ru";
import { storage } from "@/services/storage.service";

const DICTIONARIES: Record<Lang, Dictionary> = { uz, en, ru };

interface LanguageContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: TranslateFn;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(DEFAULT_LANG);

  useEffect(() => {
    void storage.loadLang().then((saved) => {
      if (saved && (LANGS as readonly string[]).includes(saved)) setLangState(saved as Lang);
    });
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    void storage.saveLang(l);
  }, []);

  const t = useCallback<TranslateFn>(
    (key, params?: TranslateParams) => {
      let text: string = DICTIONARIES[lang][key] ?? en[key] ?? key;
      if (params) {
        for (const [k, v] of Object.entries(params)) text = text.replaceAll(`{${k}}`, String(v));
      }
      return text;
    },
    [lang],
  );

  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useTranslation(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useTranslation must be used inside <LanguageProvider>");
  return ctx;
}
