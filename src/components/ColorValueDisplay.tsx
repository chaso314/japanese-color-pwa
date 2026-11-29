import { useEffect, useRef, useState } from "react";
import { formatColorValues } from "../domain/color/colorFormatter";
import type { CalculatedColor } from "../domain/color/colorTypes";
import { useLocale } from "../hooks/useLocale";
import { copyText } from "../utils/clipboard";
import styles from "./ColorValueDisplay.module.css";
import { CopyButton } from "./CopyButton";

type FormatKey = "HEX" | "RGB" | "HSV";

interface FeedbackState {
  status: "success" | "error";
  key: FormatKey;
  message: string;
}

export interface ColorValueDisplayProps {
  calculated: CalculatedColor;
  variant?: "default" | "compact";
  surfaceTone?: "default" | "on-light" | "on-dark";
}

/**
 * HEX / RGB / HSV を共通フォーマッターで表示し、値クリックとコピーアイコンの両方でコピーできる部品。
 */
export function ColorValueDisplay({
  calculated,
  variant = "default",
  surfaceTone = "default",
}: ColorValueDisplayProps) {
  const { t } = useLocale();
  const formatted = formatColorValues(calculated);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = async (key: FormatKey, value: string) => {
    const ok = await copyText(value);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    setFeedback(
      ok
        ? { status: "success", key, message: t.colorValueDisplay.copiedFeedback(key, value) }
        : {
            status: "error",
            key,
            message: t.colorValueDisplay.copyFailedFeedback(key),
          },
    );
    timerRef.current = window.setTimeout(() => {
      setFeedback(null);
      timerRef.current = null;
    }, 2500);
  };

  const rows: ReadonlyArray<{ key: FormatKey; value: string }> = [
    { key: "HEX", value: formatted.hex },
    { key: "RGB", value: formatted.rgb },
    { key: "HSV", value: formatted.hsv },
  ];

  return (
    <div className={styles.container} data-variant={variant} data-tone={surfaceTone}>
      {rows.map((row) => {
        const isCopied = feedback?.status === "success" && feedback.key === row.key;
        return (
          <div key={row.key} className={styles.row}>
            <span className={styles.label} translate="no">
              {row.key}
            </span>
            <button
              type="button"
              className={styles.valueButton}
              onClick={() => void handleCopy(row.key, row.value)}
              aria-label={t.colorValueDisplay.copyValueAria(row.key, row.value)}
              data-testid={`value-button-${row.key}`}
              translate="no"
            >
              {row.value}
            </button>
            <CopyButton
              ariaLabel={t.colorValueDisplay.copyIconAria(row.key)}
              copied={isCopied}
              size={variant}
              surfaceTone={surfaceTone}
              onClick={() => void handleCopy(row.key, row.value)}
            />
          </div>
        );
      })}
      <p
        className={
          feedback?.status === "error"
            ? `${styles.feedback} ${styles.feedbackError}`
            : styles.feedback
        }
        data-active={feedback ? "true" : "false"}
        role="status"
        aria-live="polite"
      >
        {feedback?.message ?? ""}
      </p>
    </div>
  );
}
