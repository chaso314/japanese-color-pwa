import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { Link } from "react-router";
import { ColorSwatch } from "../../components/ColorSwatch";
import { ErrorState } from "../../components/ErrorState";
import {
  formatPaletteExport,
  fromResolvedSavedPalette,
  type PaletteExportFormat,
} from "../../domain/harmony/paletteExporter";
import { useLocale } from "../../hooks/useLocale";
import { formatColorPrimaryName, formatColorSecondaryName } from "../../i18n/colorDisplay";
import type { StorageBackupService } from "../../storage/backupService";
import { copyText } from "../../utils/clipboard";
import { getDirectionLabel, getTierLabel } from "../../utils/colorLabels";
import type { FavoritesService, ResolvedFavorite } from "../favorites/favoritesService";
import styles from "./SavedCollectionPage.module.css";
import type { ResolvedSavedPalette, SavedPalettesService } from "./savedPalettesService";

export interface SavedCollectionPageProps {
  favoritesService: FavoritesService | null;
  savedPalettesService: SavedPalettesService | null;
  backupService?: StorageBackupService | null;
  storageError?: string | null;
}

export function SavedCollectionPage({
  favoritesService,
  savedPalettesService,
  backupService = null,
  storageError = null,
}: SavedCollectionPageProps) {
  const { locale, t } = useLocale();
  const [favorites, setFavorites] = useState<readonly ResolvedFavorite[]>([]);
  const [palettes, setPalettes] = useState<readonly ResolvedSavedPalette[]>([]);
  const [loadError, setLoadError] = useState<string | null>(storageError);
  const [actionFeedback, setActionFeedback] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);
  const [loading, setLoading] = useState(
    Boolean(favoritesService && savedPalettesService && !storageError),
  );
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const reloadCollections = useCallback(async () => {
    if (!favoritesService || !savedPalettesService) {
      return;
    }
    const [favList, paletteList] = await Promise.all([
      favoritesService.listFavorites(),
      savedPalettesService.listPalettes(),
    ]);
    setFavorites(favList);
    setPalettes(paletteList);
  }, [favoritesService, savedPalettesService]);

  useEffect(() => {
    if (!favoritesService || !savedPalettesService) {
      return;
    }
    let cancelled = false;
    Promise.all([favoritesService.listFavorites(), savedPalettesService.listPalettes()])
      .then(([favList, paletteList]) => {
        if (!cancelled) {
          setFavorites(favList);
          setPalettes(paletteList);
          setLoading(false);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : t.saved.loadErrorDefault);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [favoritesService, savedPalettesService, t.saved.loadErrorDefault]);

  const handleRemoveFavorite = async (colorValueId: string) => {
    if (!favoritesService) return;
    try {
      await favoritesService.removeFavorite(colorValueId);
      setFavorites((prev) => prev.filter((item) => item.colorValueId !== colorValueId));
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : t.saved.deleteErrorDefault);
    }
  };

  const handleRemovePalette = async (paletteId: string) => {
    if (!savedPalettesService) return;
    try {
      await savedPalettesService.removePalette(paletteId);
      setPalettes((prev) => prev.filter((item) => item.id !== paletteId));
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : t.saved.deleteErrorDefault);
    }
  };

  const handleBulkCopyPalette = async (
    palette: ResolvedSavedPalette,
    format: PaletteExportFormat,
    formatLabel: string,
  ) => {
    const exported = formatPaletteExport(fromResolvedSavedPalette(palette), format);
    const copied = await copyText(exported);
    setActionFeedback({
      type: copied ? "ok" : "error",
      text: copied
        ? t.saved.bulkCopySuccess(palette.name, formatLabel)
        : t.saved.bulkCopyFailed(formatLabel),
    });
  };

  const handleExportBackup = async () => {
    if (!backupService) {
      setActionFeedback({
        type: "error",
        text: storageError ?? t.saved.backupUnavailable,
      });
      return;
    }
    try {
      const payload = await backupService.exportBackup();
      const json = `${JSON.stringify(payload, null, 2)}\n`;
      if (typeof URL.createObjectURL === "function") {
        const blob = new Blob([json], { type: "application/json" });
        const downloadUrl = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = downloadUrl;
        anchor.download = `japanese-color-pwa-backup-${payload.exportedAt.slice(0, 10)}.json`;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        URL.revokeObjectURL(downloadUrl);
      }
      setActionFeedback({
        type: "ok",
        text: t.saved.exportSuccess(payload.favorites.length, payload.savedPalettes.length),
      });
    } catch (error) {
      setActionFeedback({
        type: "error",
        text: error instanceof Error ? error.message : t.saved.backupErrorDefault,
      });
    }
  };

  const handleImportFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    if (!backupService) {
      setActionFeedback({
        type: "error",
        text: storageError ?? t.saved.backupUnavailable,
      });
      return;
    }
    try {
      const rawText = await file.text();
      const result = await backupService.importBackupJson(rawText);
      await reloadCollections();
      setActionFeedback({
        type: "ok",
        text: t.saved.importSuccess(
          result.importedFavorites,
          result.updatedFavorites,
          result.importedPalettes,
          result.updatedPalettes,
        ),
      });
    } catch (error) {
      setActionFeedback({
        type: "error",
        text: error instanceof Error ? error.message : t.saved.backupErrorDefault,
      });
    }
  };

  return (
    <div className={styles.page}>
      <header>
        <h1 className={styles.heading}>{t.saved.heading}</h1>
        <p className={styles.lead}>{t.saved.lead}</p>
      </header>

      {loadError ? (
        <ErrorState title={t.saved.storageErrorTitle} message={loadError} showHomeLink={true} />
      ) : null}

      {loading ? <p role="status">{t.saved.loading}</p> : null}

      <section className={styles.section} aria-labelledby="saved-favorites-heading">
        <h2 id="saved-favorites-heading" className={styles.sectionTitle}>
          {t.saved.favoritesHeading(favorites.length)}
        </h2>
        {favorites.length === 0 ? (
          <p className={styles.emptyText}>{t.saved.favoritesEmpty}</p>
        ) : (
          <ul className={styles.favGrid}>
            {favorites.map((fav) => {
              const primaryName = formatColorPrimaryName(fav, locale);
              const secondaryName = formatColorSecondaryName(fav, locale);
              return (
                <li key={fav.colorValueId} className={styles.favCard}>
                  <div className={styles.favHeader}>
                    <ColorSwatch
                      hex={fav.hex}
                      label={t.saved.swatchAriaLabel(primaryName)}
                      size="sm"
                    />
                    <div>
                      <h3 className={styles.favName} translate="no">
                        {primaryName}
                      </h3>
                      {locale === "en" && secondaryName ? (
                        <p className={styles.favMeta}>{secondaryName}</p>
                      ) : null}
                      <p className={styles.favMeta} translate="no">
                        {fav.hex}
                      </p>
                    </div>
                  </div>
                  {fav.isDeprecated ? (
                    <p className={styles.deprecatedNote}>{t.saved.deprecatedFavoriteNote}</p>
                  ) : null}
                  <div className={styles.cardActions}>
                    {!fav.isDeprecated ? (
                      <>
                        <Link
                          to={`/dictionary/${fav.colorId}?valueId=${encodeURIComponent(fav.colorValueId)}`}
                          className={styles.linkButton}
                        >
                          {t.saved.openDictionary}
                        </Link>
                        <Link
                          to={`/harmony?base=${encodeURIComponent(fav.colorValueId)}`}
                          className={styles.linkButton}
                        >
                          {t.saved.proposeHarmony}
                        </Link>
                      </>
                    ) : null}
                    <button
                      type="button"
                      className={styles.dangerButton}
                      onClick={() => void handleRemoveFavorite(fav.colorValueId)}
                    >
                      {t.saved.deleteButton}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className={styles.section} aria-labelledby="saved-palettes-heading">
        <h2 id="saved-palettes-heading" className={styles.sectionTitle}>
          {t.saved.palettesHeading(palettes.length)}
        </h2>
        {palettes.length === 0 ? (
          <p className={styles.emptyText}>{t.saved.palettesEmpty}</p>
        ) : (
          <ul className={styles.paletteList}>
            {palettes.map((palette) => {
              const baseDisplayName = formatColorPrimaryName(
                {
                  name: palette.baseName,
                  ...(palette.baseRomanizedName !== undefined
                    ? { romanizedName: palette.baseRomanizedName }
                    : {}),
                },
                locale,
              );
              return (
                <li key={palette.id} className={styles.paletteCard}>
                  <div className={styles.paletteHeader}>
                    <div>
                      <h3 className={styles.paletteTitle}>{palette.name}</h3>
                      <span className={styles.paletteDate}>
                        {t.saved.paletteMeta(
                          baseDisplayName,
                          palette.baseHex,
                          palette.createdAt.slice(0, 10),
                        )}
                      </span>
                    </div>
                    <div className={styles.cardActions}>
                      {!palette.baseIsDeprecated ? (
                        <Link
                          to={`/harmony?base=${encodeURIComponent(palette.baseColorValueId)}&seed=${palette.seed}`}
                          className={styles.linkButton}
                        >
                          {t.saved.openInHarmony}
                        </Link>
                      ) : null}
                      <button
                        type="button"
                        className={styles.linkButton}
                        aria-label={t.saved.copyPaletteAria("CSS", palette.name)}
                        onClick={() => void handleBulkCopyPalette(palette, "css", "CSS")}
                      >
                        CSS
                      </button>
                      <button
                        type="button"
                        className={styles.linkButton}
                        aria-label={t.saved.copyPaletteAria("JSON", palette.name)}
                        onClick={() => void handleBulkCopyPalette(palette, "json", "JSON")}
                      >
                        JSON
                      </button>
                      <button
                        type="button"
                        className={styles.linkButton}
                        aria-label={t.saved.copyPaletteAria("CSV", palette.name)}
                        onClick={() => void handleBulkCopyPalette(palette, "csv", "CSV")}
                      >
                        CSV
                      </button>
                      <button
                        type="button"
                        className={styles.dangerButton}
                        onClick={() => void handleRemovePalette(palette.id)}
                      >
                        {t.saved.deleteButton}
                      </button>
                    </div>
                  </div>

                  <ul className={styles.slotStrip}>
                    {palette.slots.map((slot) => {
                      const slotKey = `${palette.id}-${slot.direction}-${slot.tier}`;
                      if (!slot.hex || !slot.name) {
                        return (
                          <li key={slotKey} className={styles.miniMissing}>
                            <div>
                              {getDirectionLabel(slot.direction, locale)} /{" "}
                              {getTierLabel(slot.tier, locale)}
                            </div>
                            <div>{t.saved.insufficientCandidates}</div>
                          </li>
                        );
                      }
                      const slotDisplayName = formatColorPrimaryName(
                        {
                          name: slot.name,
                          ...(slot.romanizedName !== undefined
                            ? { romanizedName: slot.romanizedName }
                            : {}),
                        },
                        locale,
                      );
                      return (
                        <li key={slotKey} className={styles.miniSlot}>
                          <span
                            className={styles.miniColor}
                            style={{ backgroundColor: slot.hex }}
                            aria-hidden="true"
                          />
                          <span className={styles.miniName}>
                            <span translate="no">{slotDisplayName}</span>
                            {slot.isDeprecated ? t.saved.deprecatedSuffix : ""}
                          </span>
                          <span className={styles.miniHex} translate="no">
                            {slot.hex}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className={styles.section} aria-labelledby="saved-backup-heading">
        <h2 id="saved-backup-heading" className={styles.sectionTitle}>
          {t.saved.backupHeading}
        </h2>
        <p className={styles.emptyText}>{t.saved.backupLead}</p>
        <div className={styles.backupActions}>
          <button
            type="button"
            className={styles.linkButton}
            onClick={() => void handleExportBackup()}
          >
            {t.saved.exportBackupButton}
          </button>
          <button
            type="button"
            className={styles.linkButton}
            onClick={() => importInputRef.current?.click()}
          >
            {t.saved.importBackupButton}
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            className={styles.hiddenFileInput}
            aria-label={t.saved.importBackupButton}
            onChange={(event) => void handleImportFileChange(event)}
          />
        </div>
        {actionFeedback ? (
          <p
            className={actionFeedback.type === "error" ? styles.errorText : styles.statusText}
            role="status"
            aria-live="polite"
          >
            {actionFeedback.text}
          </p>
        ) : null}
      </section>
    </div>
  );
}
