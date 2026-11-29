import { useTheme } from "../hooks/useTheme";
import styles from "./ThemeToggle.module.css";

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const nextLabel = theme === "light" ? "ダークモードへ切替" : "ライトモードへ切替";

  return (
    <button
      type="button"
      className={styles.button}
      onClick={toggleTheme}
      aria-label={nextLabel}
      aria-pressed={theme === "dark"}
    >
      <span aria-hidden="true">{theme === "light" ? "☀️" : "🌙"}</span>
      <span>{theme === "light" ? "ライト" : "ダーク"}</span>
    </button>
  );
}
