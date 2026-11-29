import { createContext } from "react";
import type { Locale } from "../../i18n/localeTypes";

export interface LocaleContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
}

/**
 * LocaleProvider 外でレンダーされる単体テスト等でも既存どおり日本語で動作するよう、
 * デフォルト値は "ja" を保持する。
 */
export const LocaleContext = createContext<LocaleContextValue>({
  locale: "ja",
  setLocale: () => {},
  toggleLocale: () => {},
});
