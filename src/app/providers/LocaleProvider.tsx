import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { Locale } from "../../i18n/localeTypes";
import { LocaleContext } from "./localeContext";

export const LOCALE_STORAGE_KEY = "japanese-color-pwa:locale";

function resolveInitialLocale(): Locale {
  try {
    if (typeof window === "undefined") {
      return "ja";
    }
    return window.localStorage.getItem(LOCALE_STORAGE_KEY) === "en" ? "en" : "ja";
  } catch {
    return "ja";
  }
}

export interface LocaleProviderProps {
  children: ReactNode;
}

export function LocaleProvider({ children }: LocaleProviderProps) {
  const [locale, setLocaleState] = useState<Locale>(resolveInitialLocale);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = locale;
    }
  }, [locale]);

  const setLocale = useCallback((nextLocale: Locale) => {
    setLocaleState(nextLocale);
    try {
      if (typeof window !== "undefined") {
        window.localStorage.setItem(LOCALE_STORAGE_KEY, nextLocale);
      }
    } catch {
      // localStorage が制限された環境でも表示言語の状態自体は更新を継続する
    }
  }, []);

  const toggleLocale = useCallback(() => {
    setLocale(locale === "ja" ? "en" : "ja");
  }, [locale, setLocale]);

  return (
    <LocaleContext.Provider value={{ locale, setLocale, toggleLocale }}>
      {children}
    </LocaleContext.Provider>
  );
}
