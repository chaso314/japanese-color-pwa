import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import { ColorPickerDropdown, type ColorPickerOption } from "../../components/ColorPickerDropdown";
import { ColorSwatch } from "../../components/ColorSwatch";
import { ColorValueDisplay } from "../../components/ColorValueDisplay";
import { ErrorState } from "../../components/ErrorState";
import type { ColorRepository, ColorValueWithSource } from "../../data/colorRepository";
import { getReadableTextColor } from "../../domain/color/colorFormatter";
import {
  formatPaletteExport,
  fromResolvedHarmonyResult,
  type PaletteExportFormat,
} from "../../domain/harmony/paletteExporter";
import { copyText } from "../../utils/clipboard";
import type { FavoritesService } from "../favorites/favoritesService";
import type { SavedPalettesService } from "../saved-palettes/savedPalettesService";
import { useLocale } from "../../hooks/useLocale";
import {
  formatColorPrimaryName,
  formatColorSecondaryName,
  getSourceTitle,
} from "../../i18n/colorDisplay";
import { getDirectionLabel, getTierLabel } from "../../utils/colorLabels";
import styles from "./HarmonyPage.module.css";
import { generateHarmonyPalette, pickRandomBaseColorValueId } from "./harmonyService";

export interface HarmonyPageProps {
  repository: ColorRepository;
  favoritesService: FavoritesService | null;
  savedPalettesService: SavedPalettesService | null;
  storageError?: string | null;
}

function parseSeed(raw: string | null): number {
  if (!raw) {
    return 1;
  }
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : 1;
}

export function HarmonyPage({
  repository,
  favoritesService,
  savedPalettesService,
  storageError = null,
}: HarmonyPageProps) {
  const { locale, t } = useLocale();
  const [searchParams, setSearchParams] = useSearchParams();
  const baseParam = searchParams.get("base");
  const seed = parseSeed(searchParams.get("seed"));

  const sortedEntries = useMemo(() => {
    return [...repository.getPublishedEntries()].sort((a, b) => {
      if (locale === "en") {
        const aKey = a.color.romanizedName ?? a.color.name;
        const bKey = b.color.romanizedName ?? b.color.name;
        return aKey.localeCompare(bKey, "en");
      }
      const aKey = a.color.reading ?? a.color.name;
      const bKey = b.color.reading ?? b.color.name;
      return aKey.localeCompare(bKey, "ja");
    });
  }, [repository, locale]);

  const [initialRandomBaseId] = useState<string | undefined>(() =>
    pickRandomBaseColorValueId(
      repository,
      (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0,
    ),
  );

  const resolvedBaseValue: ColorValueWithSource | undefined = useMemo(() => {
    if (baseParam) {
      const explicit = repository.getColorValueById(baseParam);
      if (explicit) {
        const parent = repository.getColorById(explicit.value.colorId);
        if (parent?.status === "published") {
          return explicit;
        }
      }
    }
    if (initialRandomBaseId) {
      const randomPicked = repository.getColorValueById(initialRandomBaseId);
      if (randomPicked) {
        return randomPicked;
      }
    }
    return sortedEntries[0]?.preferredValue;
  }, [repository, baseParam, initialRandomBaseId, sortedEntries]);

  const harmonyResult = useMemo(() => {
    if (!resolvedBaseValue) {
      return undefined;
    }
    return generateHarmonyPalette(repository, resolvedBaseValue.value.id, { seed });
  }, [repository, resolvedBaseValue, seed]);

  const [favoriteIds, setFavoriteIds] = useState<ReadonlySet<string>>(() => new Set());
  const [paletteName, setPaletteName] = useState("");
  const [feedback, setFeedback] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (!favoritesService) {
      return;
    }
    let cancelled = false;
    favoritesService
      .listFavorites()
      .then((items) => {
        if (!cancelled) {
          setFavoriteIds(new Set(items.map((item) => item.colorValueId)));
        }
      })
      .catch(() => {
        // IndexedDB 取得失敗時はお気に入り表示のみ空で継続する
      });
    return () => {
      cancelled = true;
    };
  }, [favoritesService]);

  const isSelectedBaseAlternative =
    resolvedBaseValue !== undefined && resolvedBaseValue.value.role !== "preferred";

  const pickerOptions = useMemo<readonly ColorPickerOption[]>(() => {
    const baseOptions: ColorPickerOption[] = sortedEntries.map((entry) => ({
      valueId: entry.preferredValue.value.id,
      name: entry.color.name,
      ...(entry.color.reading !== undefined ? { reading: entry.color.reading } : {}),
      ...(entry.color.romanizedName !== undefined
        ? { romanizedName: entry.color.romanizedName }
        : {}),
      ...(entry.color.englishName !== undefined ? { englishName: entry.color.englishName } : {}),
      hex: entry.preferredValue.calculated.hex,
    }));

    if (isSelectedBaseAlternative && resolvedBaseValue) {
      const altColor = repository.getColorById(resolvedBaseValue.value.colorId);
      if (altColor) {
        return [
          {
            valueId: resolvedBaseValue.value.id,
            name: altColor.name,
            ...(altColor.reading !== undefined ? { reading: altColor.reading } : {}),
            ...(altColor.romanizedName !== undefined
              ? { romanizedName: altColor.romanizedName }
              : {}),
            ...(altColor.englishName !== undefined ? { englishName: altColor.englishName } : {}),
            hex: resolvedBaseValue.calculated.hex,
            badge: t.harmony.altBadge,
          },
          ...baseOptions,
        ];
      }
    }
    return baseOptions;
  }, [sortedEntries, isSelectedBaseAlternative, resolvedBaseValue, repository, t.harmony.altBadge]);

  if (!harmonyResult) {
    return <ErrorState title={t.harmony.notFoundTitle} message={t.harmony.notFoundMessage} />;
  }

  const handleBaseChange = (nextBaseValueId: string) => {
    setFeedback(null);
    setSearchParams({ base: nextBaseValueId, seed: String(seed) }, { replace: true });
  };

  const handleRandomBaseColor = () => {
    const currentId = harmonyResult.baseValue.value.id;
    let nextId: string | undefined;
    const baseSeed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const picked = pickRandomBaseColorValueId(repository, baseSeed + attempt);
      if (picked && picked !== currentId) {
        nextId = picked;
        break;
      }
    }
    const resolvedNext = nextId ?? pickRandomBaseColorValueId(repository, baseSeed);
    if (resolvedNext) {
      handleBaseChange(resolvedNext);
    }
  };

  const handleRegenerate = () => {
    const nextSeed = (seed + 1 + Math.floor(Math.random() * 1000)) >>> 0;
    setFeedback(null);
    setSearchParams(
      { base: harmonyResult.baseValue.value.id, seed: String(nextSeed) },
      { replace: true },
    );
  };

  const handleToggleFavorite = async (
    valueWithSource: ColorValueWithSource,
    colorName: string,
    displayColorName: string,
  ) => {
    if (!favoritesService) {
      setFeedback({
        type: "error",
        text: storageError ?? t.harmony.storageUnavailableFav,
      });
      return;
    }
    try {
      const added = await favoritesService.toggleFavorite(valueWithSource, colorName);
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        if (added) {
          next.add(valueWithSource.value.id);
        } else {
          next.delete(valueWithSource.value.id);
        }
        return next;
      });
      setFeedback({
        type: "ok",
        text: added
          ? t.harmony.favAddedFeedback(displayColorName, valueWithSource.calculated.hex)
          : t.harmony.favRemovedFeedback(displayColorName, valueWithSource.calculated.hex),
      });
    } catch (error) {
      setFeedback({
        type: "error",
        text: error instanceof Error ? error.message : t.harmony.favSaveError,
      });
    }
  };

  const handleSavePalette = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!savedPalettesService) {
      setFeedback({
        type: "error",
        text: storageError ?? t.harmony.storageUnavailablePalette,
      });
      return;
    }
    try {
      const baseDisplayName = formatColorPrimaryName(harmonyResult.baseColor, locale);
      const resolvedPaletteName =
        locale === "en" && paletteName.trim().length === 0
          ? t.harmony.autoPaletteName(baseDisplayName)
          : paletteName;
      const saved = await savedPalettesService.saveHarmonyPalette(
        harmonyResult,
        resolvedPaletteName,
      );
      setPaletteName("");
      setFeedback({
        type: "ok",
        text: t.harmony.paletteSavedFeedback(saved.name),
      });
    } catch (error) {
      setFeedback({
        type: "error",
        text: error instanceof Error ? error.message : t.harmony.paletteSaveError,
      });
    }
  };

  const handleBulkCopy = async (format: PaletteExportFormat, formatLabel: string) => {
    const resolvedName = paletteName.trim();
    const exportable = fromResolvedHarmonyResult(
      harmonyResult,
      resolvedName.length > 0 ? resolvedName : undefined,
    );
    const copied = await copyText(formatPaletteExport(exportable, format));
    setFeedback({
      type: copied ? "ok" : "error",
      text: copied ? t.harmony.bulkCopySuccess(formatLabel) : t.harmony.bulkCopyFailed(formatLabel),
    });
  };

  const baseIsFavorite = favoriteIds.has(harmonyResult.baseValue.value.id);
  const basePrimaryName = formatColorPrimaryName(harmonyResult.baseColor, locale);
  const baseReferenceNote =
    locale === "ja"
      ? harmonyResult.groups[0]?.referenceNote
      : harmonyResult.raw.baseReliability === "achromatic"
        ? t.harmony.achromaticNote
        : harmonyResult.raw.baseReliability === "low-chroma"
          ? t.harmony.lowChromaNote
          : harmonyResult.groups[0]?.referenceNote;

  return (
    <div className={styles.page}>
      <header>
        <h1 className={styles.heading}>{t.harmony.heading}</h1>
        <p className={styles.lead}>{t.harmony.lead}</p>
      </header>

      <section className={styles.basePanel} aria-label={t.harmony.basePanelAriaLabel}>
        <div className={styles.controlsGrid}>
          <div className={styles.field}>
            <span id="harmony-base-label" className={styles.label}>
              {t.harmony.selectBaseLabel}
            </span>
            <ColorPickerDropdown
              id="harmony-base-select"
              labelId="harmony-base-label"
              options={pickerOptions}
              selectedValueId={harmonyResult.baseValue.value.id}
              onSelect={handleBaseChange}
            />
          </div>

          <div className={styles.actionRow}>
            <button type="button" className={styles.button} onClick={handleRandomBaseColor}>
              {t.harmony.randomBaseButton}
            </button>
            <button type="button" className={styles.button} onClick={handleRegenerate}>
              {t.harmony.regenerateButton}
            </button>
            <button
              type="button"
              className={`${styles.button} ${styles.favButton}`}
              aria-pressed={baseIsFavorite}
              onClick={() =>
                void handleToggleFavorite(
                  harmonyResult.baseValue,
                  harmonyResult.baseColor.name,
                  basePrimaryName,
                )
              }
            >
              {baseIsFavorite ? t.harmony.favoriteAddedButton : t.harmony.favoriteAddButton}
            </button>
          </div>
        </div>

        <div className={styles.baseTop}>
          <ColorSwatch
            hex={harmonyResult.baseValue.calculated.hex}
            label={t.harmony.baseSwatchAriaLabel(basePrimaryName)}
            size="lg"
          />
          <div className={styles.baseMeta}>
            <div className={styles.baseTitleRow}>
              <h2 className={styles.baseName} translate="no">
                {basePrimaryName}
              </h2>
              <span className={styles.baseSub}>
                H: {Math.round(harmonyResult.raw.baseHue)}° / C*ab:{" "}
                {harmonyResult.raw.baseChroma.toFixed(1)}
              </span>
            </div>
            <p className={styles.baseSub}>
              {t.harmony.sourceLineLabel}
              {getSourceTitle(harmonyResult.baseValue.source, locale)}
              {locale === "en"
                ? ` (${harmonyResult.baseValue.value.role === "preferred" ? t.harmony.prefBadge : t.harmony.altBadge})`
                : `（${harmonyResult.baseValue.value.role === "preferred" ? t.harmony.prefBadge : t.harmony.altBadge}）`}
            </p>
            <ColorValueDisplay calculated={harmonyResult.baseValue.calculated} />
          </div>
        </div>

        <form className={styles.saveForm} onSubmit={(event) => void handleSavePalette(event)}>
          <label htmlFor="palette-name-input" className={styles.label} style={{ width: "100%" }}>
            {t.harmony.saveFormLabel}
          </label>
          <input
            id="palette-name-input"
            type="text"
            className={styles.input}
            value={paletteName}
            onChange={(event) => setPaletteName(event.target.value)}
            placeholder={t.harmony.saveInputPlaceholder(basePrimaryName)}
          />
          <button type="submit" className={`${styles.button} ${styles.primaryButton}`}>
            {t.harmony.saveButton}
          </button>
        </form>

        <div className={styles.bulkCopyRow} role="group" aria-label={t.harmony.bulkCopyLabel}>
          <span className={styles.bulkCopyLabel}>{t.harmony.bulkCopyLabel}</span>
          <button
            type="button"
            className={styles.bulkCopyButton}
            onClick={() => void handleBulkCopy("css", t.harmony.bulkCopyCssButton)}
          >
            {t.harmony.bulkCopyCssButton}
          </button>
          <button
            type="button"
            className={styles.bulkCopyButton}
            onClick={() => void handleBulkCopy("json", t.harmony.bulkCopyJsonButton)}
          >
            {t.harmony.bulkCopyJsonButton}
          </button>
          <button
            type="button"
            className={styles.bulkCopyButton}
            onClick={() => void handleBulkCopy("csv", t.harmony.bulkCopyCsvButton)}
          >
            {t.harmony.bulkCopyCsvButton}
          </button>
        </div>

        {harmonyResult.raw.baseReliability !== "reliable" && baseReferenceNote ? (
          <div className={styles.noticeBox} role="note">
            {baseReferenceNote}
          </div>
        ) : null}

        {storageError ? (
          <p className={styles.errorText} role="alert">
            {storageError}
          </p>
        ) : null}

        {feedback ? (
          <p
            className={feedback.type === "error" ? styles.errorText : styles.statusText}
            role="status"
            aria-live="polite"
          >
            {feedback.text}
          </p>
        ) : null}
      </section>

      <section aria-label={t.harmony.groupsAriaLabel}>
        <div className={styles.groupsGrid}>
          {harmonyResult.groups.map((group) => (
            <section key={group.direction} className={styles.groupCard}>
              <header className={styles.groupHeader}>
                <h2 className={styles.groupTitle}>{getDirectionLabel(group.direction, locale)}</h2>
                <p className={styles.groupMeta}>
                  {group.targetHue !== undefined
                    ? t.harmony.targetHueLabel(Math.round(group.targetHue), group.hueReferenceOnly)
                    : t.harmony.achromaticReferenceOnly}
                </p>
              </header>

              <ul className={styles.slotsList}>
                {group.slots.map((slot) => {
                  if (!slot.resolved) {
                    const missingReasonText =
                      locale === "ja"
                        ? (slot.missingReason ?? t.harmony.missingFallbackReason)
                        : t.harmony.missingCandidateReasonText(
                            getTierLabel(slot.tier, locale),
                            slot.targetLightness,
                          );
                    return (
                      <li key={`${group.direction}-${slot.tier}`} className={styles.slotMissing}>
                        <div className={styles.slotHeader}>
                          <span className={styles.tierBadge}>
                            {t.harmony.tierTargetLightness(
                              getTierLabel(slot.tier, locale),
                              slot.targetLightness,
                            )}
                          </span>
                          <span>{t.harmony.insufficientCandidates}</span>
                        </div>
                        <span>{missingReasonText}</span>
                      </li>
                    );
                  }

                  const { color, valueWithSource, candidate } = slot.resolved;
                  const isFav = favoriteIds.has(valueWithSource.value.id);
                  const readableTextColor = getReadableTextColor(valueWithSource.calculated.rgb);
                  const cardTone = readableTextColor === "#111111" ? "light" : "dark";
                  const surfaceTone = cardTone === "light" ? "on-light" : "on-dark";
                  const slotPrimaryName = formatColorPrimaryName(color, locale);
                  const slotSecondaryName = formatColorSecondaryName(color, locale);

                  return (
                    <li
                      key={`${group.direction}-${slot.tier}`}
                      className={styles.slotCard}
                      style={{ backgroundColor: valueWithSource.calculated.hex }}
                      data-hex={valueWithSource.calculated.hex}
                      data-tone={cardTone}
                      data-testid={`harmony-slot-${group.direction}-${slot.tier}`}
                    >
                      <div className={styles.slotHeader}>
                        <div className={styles.slotHeaderLeft}>
                          <span className={styles.tierBadge}>
                            {t.harmony.tierActualLightness(
                              getTierLabel(slot.tier, locale),
                              Math.round(valueWithSource.calculated.lab.l),
                            )}
                          </span>
                          {candidate.isBaseColor ? (
                            <span className={styles.baseBadge}>{t.harmony.baseBadge}</span>
                          ) : null}
                        </div>
                        {!candidate.isBaseColor ? (
                          <button
                            type="button"
                            className={styles.iconFavButton}
                            aria-label={
                              isFav
                                ? t.harmony.favRemoveAria(slotPrimaryName)
                                : t.harmony.favAddAria(slotPrimaryName)
                            }
                            title={isFav ? t.harmony.favRemoveTitle : t.harmony.favAddTitle}
                            aria-pressed={isFav}
                            onClick={() =>
                              void handleToggleFavorite(
                                valueWithSource,
                                color.name,
                                slotPrimaryName,
                              )
                            }
                          >
                            {isFav ? "★" : "☆"}
                          </button>
                        ) : null}
                      </div>

                      <div className={styles.slotTitleRow}>
                        <Link
                          to={`/dictionary/${color.id}?valueId=${encodeURIComponent(valueWithSource.value.id)}`}
                          className={styles.slotLink}
                          translate="no"
                        >
                          {slotPrimaryName}
                        </Link>
                        {slotSecondaryName ? (
                          <span className={styles.slotReading}>{slotSecondaryName}</span>
                        ) : null}
                      </div>

                      <p className={styles.slotMetrics}>
                        {candidate.hueDistance !== undefined
                          ? t.harmony.hueDistanceLabel(candidate.hueDistance.toFixed(1))
                          : ""}
                        ΔE00: {candidate.deltaE00.toFixed(1)}
                      </p>

                      <ColorValueDisplay
                        calculated={valueWithSource.calculated}
                        variant="compact"
                        surfaceTone={surfaceTone}
                      />
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </section>
    </div>
  );
}
