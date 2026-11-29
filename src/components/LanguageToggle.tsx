import { useLocale } from "../hooks/useLocale";
import styles from "./LanguageToggle.module.css";

/**
 * 表示言語（日本語 / English）を切り替えるトグルボタン。
 */
export function LanguageToggle() {
  const { locale, toggleLocale, t } = useLocale();

  return (
    <button
      type="button"
      className={styles.button}
      onClick={toggleLocale}
      aria-label={t.languageToggle.switchLabel}
      title={t.languageToggle.switchLabel}
      data-testid="language-toggle"
    >
      <span className={locale === "ja" ? styles.activeCode : styles.inactiveCode}>JA</span>
      <span className={styles.divider} aria-hidden="true">
        /
      </span>
      <span className={locale === "en" ? styles.activeCode : styles.inactiveCode}>EN</span>
    </button>
  );
}
