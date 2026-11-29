import { useContext } from "react";
import { LocaleContext, type LocaleContextValue } from "../app/providers/localeContext";
import { MESSAGES, type MessageCatalog } from "../i18n/messages";

export interface UseLocaleResult extends LocaleContextValue {
  t: MessageCatalog;
}

export function useLocale(): UseLocaleResult {
  const context = useContext(LocaleContext);
  return {
    ...context,
    t: MESSAGES[context.locale],
  };
}
