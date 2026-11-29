import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { normalizeSearchText } from "../features/color-search/searchService";
import { useLocale } from "../hooks/useLocale";
import { formatColorPrimaryName, formatColorSecondaryName } from "../i18n/colorDisplay";
import styles from "./ColorPickerDropdown.module.css";

export interface ColorPickerOption {
  valueId: string;
  name: string;
  reading?: string;
  romanizedName?: string;
  englishName?: string;
  hex: string;
  badge?: string;
}

export interface ColorPickerDropdownProps {
  id: string;
  labelId: string;
  options: readonly ColorPickerOption[];
  selectedValueId: string;
  onSelect: (valueId: string) => void;
}

/**
 * 色名の前に不透明な実色四角スウォッチを表示し、絞り込み検索とキーボード操作に対応するドロップダウン。
 */
export function ColorPickerDropdown({
  id,
  labelId,
  options,
  selectedValueId,
  onSelect,
}: ColorPickerDropdownProps) {
  const { locale, t } = useLocale();
  const [isOpen, setIsOpen] = useState(false);
  const [filterQuery, setFilterQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const filterInputRef = useRef<HTMLInputElement | null>(null);
  const listboxId = useId();
  const valueTextId = `${id}-value`;

  const selectedOption = useMemo(
    () => options.find((opt) => opt.valueId === selectedValueId) ?? options[0],
    [options, selectedValueId],
  );

  const filteredOptions = useMemo(() => {
    const trimmed = filterQuery.trim();
    if (trimmed.length === 0) {
      return options;
    }
    const normalized = normalizeSearchText(trimmed);
    return options.filter((opt) => {
      if (normalized.startsWith("#")) {
        return opt.hex.toLowerCase().includes(normalized);
      }
      return [
        opt.name,
        opt.reading ?? "",
        opt.romanizedName ?? "",
        opt.englishName ?? "",
        opt.hex,
      ].some((candidate) => normalizeSearchText(candidate).includes(normalized));
    });
  }, [options, filterQuery]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    filterInputRef.current?.focus();

    const handleOutsideClick = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [isOpen]);

  const openDropdown = () => {
    const currentIndex = options.findIndex((opt) => opt.valueId === selectedValueId);
    setFilterQuery("");
    setActiveIndex(currentIndex >= 0 ? currentIndex : 0);
    setIsOpen(true);
  };

  const closeDropdown = (restoreFocus: boolean) => {
    setIsOpen(false);
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  };

  const commitSelection = (valueId: string) => {
    onSelect(valueId);
    closeDropdown(true);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (!isOpen) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        openDropdown();
      }
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      closeDropdown(true);
      return;
    }

    if (filteredOptions.length === 0) {
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % filteredOptions.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + filteredOptions.length) % filteredOptions.length);
    } else if (event.key === "Enter") {
      const target = filteredOptions[activeIndex];
      if (target) {
        event.preventDefault();
        commitSelection(target.valueId);
      }
    }
  };

  if (!selectedOption) {
    return null;
  }

  return (
    <div ref={wrapperRef} className={styles.wrapper} onKeyDown={handleKeyDown}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className={styles.trigger}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-labelledby={`${labelId} ${valueTextId}`}
        onClick={() => (isOpen ? closeDropdown(false) : openDropdown())}
      >
        <span className={styles.triggerMain}>
          <span
            className={styles.swatch}
            style={{ backgroundColor: selectedOption.hex }}
            data-hex={selectedOption.hex}
            aria-hidden="true"
          />
          <span id={valueTextId} className={styles.triggerText}>
            <span translate="no">{formatColorPrimaryName(selectedOption, locale)}</span>
            {selectedOption.badge ? `（${selectedOption.badge}）` : ""}
            {formatColorSecondaryName(selectedOption, locale)
              ? ` / ${formatColorSecondaryName(selectedOption, locale)}`
              : ""}
            （<span translate="no">{selectedOption.hex}</span>）
          </span>
        </span>
        <span className={styles.caret} aria-hidden="true">
          {isOpen ? "▲" : "▼"}
        </span>
      </button>

      {isOpen ? (
        <div className={styles.popover}>
          <input
            ref={filterInputRef}
            type="search"
            className={styles.filterInput}
            aria-label={t.colorPicker.filterAriaLabel}
            placeholder={t.colorPicker.filterPlaceholder}
            value={filterQuery}
            onChange={(event) => {
              setFilterQuery(event.target.value);
              setActiveIndex(0);
            }}
          />
          {filteredOptions.length === 0 ? (
            <p className={styles.empty}>{t.colorPicker.emptyText}</p>
          ) : (
            <ul id={listboxId} role="listbox" aria-labelledby={labelId} className={styles.listbox}>
              {filteredOptions.map((option, index) => {
                const isSelected = option.valueId === selectedValueId;
                const isActive = index === activeIndex;
                const secondary = formatColorSecondaryName(option, locale);
                return (
                  <li key={option.valueId} role="none">
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      data-active={isActive ? "true" : "false"}
                      className={styles.option}
                      onClick={() => commitSelection(option.valueId)}
                    >
                      <span
                        className={styles.swatch}
                        style={{ backgroundColor: option.hex }}
                        data-hex={option.hex}
                        aria-hidden="true"
                      />
                      <span className={styles.optionName}>
                        <span translate="no">{formatColorPrimaryName(option, locale)}</span>
                        {option.badge ? `（${option.badge}）` : ""}
                      </span>
                      {secondary ? <span className={styles.optionReading}>{secondary}</span> : null}
                      <span className={styles.optionHex} translate="no">
                        {option.hex}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
