import styles from "./CopyButton.module.css";

export interface CopyButtonProps {
  ariaLabel: string;
  copied?: boolean;
  size?: "default" | "compact";
  surfaceTone?: "default" | "on-light" | "on-dark";
  onClick: () => void;
}

export function CopyButton({
  ariaLabel,
  copied = false,
  size = "default",
  surfaceTone = "default",
  onClick,
}: CopyButtonProps) {
  const iconSize = size === "compact" ? 15 : 18;

  return (
    <button
      type="button"
      className={styles.button}
      onClick={onClick}
      aria-label={ariaLabel}
      data-copied={copied ? "true" : "false"}
      data-size={size}
      data-tone={surfaceTone}
      title={ariaLabel}
    >
      {copied ? (
        <svg
          width={iconSize}
          height={iconSize}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="20 6 9 17 4 12" />
        </svg>
      ) : (
        <svg
          width={iconSize}
          height={iconSize}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      )}
    </button>
  );
}
