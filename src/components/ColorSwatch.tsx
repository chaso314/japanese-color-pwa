import styles from "./ColorSwatch.module.css";

export interface ColorSwatchProps {
  hex: string;
  label: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

/**
 * テーマ変更の影響を受けない不透明な実色スウォッチを表示する。
 */
export function ColorSwatch({ hex, label, size = "md", className }: ColorSwatchProps) {
  const sizeClass = styles[size];
  const mergedClassName = [styles.swatch, sizeClass, className].filter(Boolean).join(" ");

  return (
    <span
      className={mergedClassName}
      style={{ backgroundColor: hex }}
      data-hex={hex}
      role="img"
      aria-label={label}
    />
  );
}
