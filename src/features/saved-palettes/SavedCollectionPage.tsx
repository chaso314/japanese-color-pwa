import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ColorSwatch } from "../../components/ColorSwatch";
import { ErrorState } from "../../components/ErrorState";
import { useLocale } from "../../hooks/useLocale";
import { formatColorPrimaryName, formatColorSecondaryName } from "../../i18n/colorDisplay";
import { getDirectionLabel, getTierLabel } from "../../utils/colorLabels";
import type { FavoritesService, ResolvedFavorite } from "../favorites/favoritesService";
import styles from "./SavedCollectionPage.module.css";
import type { ResolvedSavedPalette, SavedPalettesService } from "./savedPalettesService";

export interface SavedCollectionPageProps {
  favoritesService: FavoritesService | null;
  savedPalettesService: SavedPalettesService | null;
  storageError?: string | null;
}

export function SavedCollectionPage({
  favoritesService,
  savedPalettesService,
  storageError = null,
}: SavedCollectionPageProps) {
  const { locale, t } = useLocale();
  const [favorites, setFavorites] = useState<readonly ResolvedFavorite[]>([]);
  const [palettes, setPalettes] = useState<readonly ResolvedSavedPalette[]>([]);
  const [loadError, setLoadError] = useState<string | null>(storageError);
  const [loading, setLoading] = useState(
    Boolean(favoritesService && savedPalettesService && !storageError),
  );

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
    </div>
  );
}
