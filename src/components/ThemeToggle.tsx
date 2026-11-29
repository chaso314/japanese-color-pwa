import { useLocale } from "../hooks/useLocale";
import { useTheme } from "../hooks/useTheme";
import styles from "./ThemeToggle.module.css";

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const { t } = useLocale();
  const nextLabel = theme === "light" ? t.themeToggle.toDarkAria : t.themeToggle.toLightAria;

  return (
    <button
      type="button"
      className={styles.button}
      onClick={toggleTheme}
      aria-label={nextLabel}
      aria-pressed={theme === "dark"}
    >
      <span aria-hidden="true">{theme === "light" ? "☀️" : "🌙"}</span>
      <span>{theme === "light" ? t.themeToggle.lightLabel : t.themeToggle.darkLabel}</span>
    </button>
  );
}
