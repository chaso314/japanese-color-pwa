import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { ColorSwatch } from "../../components/ColorSwatch";
import { ColorValueDisplay } from "../../components/ColorValueDisplay";
import { ErrorState } from "../../components/ErrorState";
import type { ColorRepository } from "../../data/colorRepository";
import { useLocale } from "../../hooks/useLocale";
import {
  formatColorPrimaryName,
  formatColorSecondaryName,
  formatTagLabel,
  formatValueConversionNote,
  formatValueNotes,
  getColorDescription,
  getColorOrigin,
  getSourceAuthorPublisher,
  getSourceLicenseTerms,
  getSourceTitle,
} from "../../i18n/colorDisplay";
import type { FavoritesService } from "../favorites/favoritesService";
import { getCategoryLabel, getReliabilityLabel } from "../../utils/colorLabels";
import styles from "./ColorDetailPage.module.css";
import { findNearestColors, getDictionaryDetail } from "./dictionaryService";

export interface ColorDetailPageProps {
  repository: ColorRepository;
  favoritesService?: FavoritesService | null;
  storageError?: string | null;
}

export function ColorDetailPage({
  repository,
  favoritesService = null,
  storageError = null,
}: ColorDetailPageProps) {
  const { locale, t } = useLocale();
  const { colorId } = useParams<{ colorId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const valueIdParam = searchParams.get("valueId");

  const detail = useMemo(() => {
    const id = colorId ?? "";
    return valueIdParam
      ? getDictionaryDetail(repository, id, valueIdParam)
      : getDictionaryDetail(repository, id);
  }, [repository, colorId, valueIdParam]);

  const nearestColors = useMemo(() => {
    if (!detail) {
      return [];
    }
    return findNearestColors(repository, detail.selectedValue.calculated.lab, {
      excludeColorId: detail.entry.color.id,
      limit: 6,
    });
  }, [repository, detail]);

  const selectedValueId = detail?.selectedValue.value.id ?? null;
  const [favoriteState, setFavoriteState] = useState<{
    valueId: string | null;
    active: boolean;
  }>({ valueId: null, active: false });
  const [favFeedback, setFavFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!favoritesService || !selectedValueId) {
      return;
    }
    let cancelled = false;
    favoritesService
      .isFavorite(selectedValueId)
      .then((active) => {
        if (!cancelled) {
          setFavoriteState({ valueId: selectedValueId, active });
        }
      })
      .catch(() => {
        // ストレージ参照失敗時も詳細表示自体は継続する
      });
    return () => {
      cancelled = true;
    };
  }, [favoritesService, selectedValueId]);

  if (!detail) {
    return <ErrorState title={t.detail.notFoundTitle} message={t.detail.notFoundMessage} />;
  }

  const { entry, selectedValue } = detail;
  const { color } = entry;
  const primaryName = formatColorPrimaryName(color, locale);
  const secondaryName = formatColorSecondaryName(color, locale);
  const localizedDescription = getColorDescription(color, locale);
  const localizedOrigin = getColorOrigin(color, locale);
  const localizedAuthorPublisher = getSourceAuthorPublisher(selectedValue.source, locale);
  const localizedLicenseTerms = getSourceLicenseTerms(selectedValue.source, locale);
  const localizedConversionNote = formatValueConversionNote(selectedValue.value, locale);
  const localizedValueNotes = formatValueNotes(selectedValue.value, locale);
  const isFavorite = favoriteState.valueId === selectedValue.value.id && favoriteState.active;

  const handleSelectValue = (nextValueId: string) => {
    setFavFeedback(null);
    setSearchParams({ valueId: nextValueId }, { replace: true });
  };

  const handleToggleFavorite = async () => {
    if (!favoritesService) {
      setFavFeedback(storageError ?? t.detail.storageUnavailableFav);
      return;
    }
    try {
      const added = await favoritesService.toggleFavorite(selectedValue, color.name);
      setFavoriteState({ valueId: selectedValue.value.id, active: added });
      setFavFeedback(
        added
          ? t.detail.favAddedFeedback(primaryName, selectedValue.calculated.hex)
          : t.detail.favRemovedFeedback(primaryName, selectedValue.calculated.hex),
      );
    } catch (error) {
      setFavFeedback(error instanceof Error ? error.message : t.detail.favSaveError);
    }
  };

  return (
    <article className={styles.page}>
      <nav className={styles.breadcrumbs} aria-label={t.detail.breadcrumbsAriaLabel}>
        <Link to="/">{t.detail.backToSearch}</Link>
        <Link to="/dictionary">{t.detail.backToDictionary}</Link>
      </nav>

      <section className={styles.hero} aria-labelledby="color-detail-heading">
        <ColorSwatch
          hex={selectedValue.calculated.hex}
          label={t.detail.swatchAriaLabel(primaryName, selectedValue.calculated.hex)}
          size="lg"
        />
        <div className={styles.heroMeta}>
          <span className={styles.categoryBadge}>{getCategoryLabel(color.category, locale)}</span>
          <h1 id="color-detail-heading" className={styles.title} translate="no">
            {primaryName}
          </h1>
          {locale === "ja" ? (
            color.reading || color.romanizedName ? (
              <p className={styles.reading}>
                {[color.reading, color.romanizedName].filter(Boolean).join(" / ")}
              </p>
            ) : null
          ) : secondaryName || color.reading ? (
            <p className={styles.reading}>
              {[secondaryName, color.reading].filter(Boolean).join(" / ")}
            </p>
          ) : null}
          {localizedDescription ? (
            <p className={styles.description}>{localizedDescription}</p>
          ) : null}
          {localizedOrigin ? (
            <p className={styles.origin}>
              {t.detail.originLabel}
              {localizedOrigin}
            </p>
          ) : null}
          {color.tags.length > 0 ? (
            <div className={styles.tagList} aria-label={t.detail.tagsAriaLabel}>
              {color.tags.map((tag) => (
                <Link key={tag} to={`/?q=${encodeURIComponent(tag)}`} className={styles.tagLink}>
                  #{formatTagLabel(tag, locale)}
                </Link>
              ))}
            </div>
          ) : null}
          <div className={styles.actionBar}>
            <Link
              to={`/harmony?base=${encodeURIComponent(selectedValue.value.id)}`}
              className={styles.harmonyLink}
            >
              {t.detail.proposeHarmony}
            </Link>
            <Link
              to={`/palette-3d?color=${encodeURIComponent(color.id)}`}
              className={styles.favButton}
            >
              {t.detail.viewIn3d}
            </Link>
            <button
              type="button"
              className={styles.favButton}
              aria-pressed={isFavorite}
              onClick={() => void handleToggleFavorite()}
            >
              {isFavorite ? t.detail.favoriteAddedButton : t.detail.favoriteAddButton}
            </button>
          </div>
          {favFeedback ? (
            <p className={styles.favStatus} role="status" aria-live="polite">
              {favFeedback}
            </p>
          ) : null}
        </div>
      </section>

      {entry.allValues.length > 1 ? (
        <section className={styles.section} aria-labelledby="source-variants-heading">
          <h2 id="source-variants-heading" className={styles.sectionTitle}>
            {t.detail.variantsHeading(entry.allValues.length)}
          </h2>
          <p className={styles.note}>{t.detail.variantsNote}</p>
          <div
            className={styles.variantList}
            role="group"
            aria-label={t.detail.variantsGroupAriaLabel}
          >
            {entry.allValues.map((item) => {
              const isSelected = item.value.id === selectedValue.value.id;
              const roleLabel =
                item.value.role === "preferred"
                  ? t.detail.preferredLabel
                  : t.detail.alternativeLabel;
              return (
                <button
                  key={item.value.id}
                  type="button"
                  className={styles.variantButton}
                  aria-pressed={isSelected}
                  onClick={() => handleSelectValue(item.value.id)}
                >
                  <span
                    className={styles.variantSwatch}
                    style={{ backgroundColor: item.calculated.hex }}
                    aria-hidden="true"
                  />
                  <span className={styles.variantText}>
                    <span className={styles.variantHex} translate="no">
                      {locale === "en"
                        ? `${item.calculated.hex} (${roleLabel})`
                        : `${item.calculated.hex}（${roleLabel}）`}
                    </span>
                    <span>{getSourceTitle(item.source, locale)}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className={styles.section} aria-labelledby="color-values-heading">
        <h2 id="color-values-heading" className={styles.sectionTitle}>
          {t.detail.valuesHeading}
        </h2>
        <ColorValueDisplay calculated={selectedValue.calculated} />
        <p className={styles.note}>{t.detail.hexApproximationNote}</p>
      </section>

      <section className={styles.section} aria-labelledby="source-meta-heading">
        <h2 id="source-meta-heading" className={styles.sectionTitle}>
          {t.detail.sourceMetaHeading}
        </h2>
        <dl className={styles.dl}>
          <div className={styles.dlRow}>
            <dt className={styles.dt}>{t.detail.sourceTitle}</dt>
            <dd className={styles.dd}>{getSourceTitle(selectedValue.source, locale)}</dd>
          </div>
          {localizedAuthorPublisher ? (
            <div className={styles.dlRow}>
              <dt className={styles.dt}>{t.detail.sourceAuthorPublisher}</dt>
              <dd className={styles.dd}>{localizedAuthorPublisher}</dd>
            </div>
          ) : null}
          <div className={styles.dlRow}>
            <dt className={styles.dt}>{t.detail.reliability}</dt>
            <dd className={styles.dd}>
              {getReliabilityLabel(selectedValue.value.reliability, locale)}
            </dd>
          </div>
          {selectedValue.value.originalValue ? (
            <div className={styles.dlRow}>
              <dt className={styles.dt}>{t.detail.originalNotation}</dt>
              <dd className={styles.dd} translate="no">
                {selectedValue.value.originalValue.format}:{" "}
                {selectedValue.value.originalValue.value}
              </dd>
            </div>
          ) : null}
          {localizedConversionNote ? (
            <div className={styles.dlRow}>
              <dt className={styles.dt}>{t.detail.conversionNote}</dt>
              <dd className={styles.dd}>{localizedConversionNote}</dd>
            </div>
          ) : null}
          {localizedValueNotes ? (
            <div className={styles.dlRow}>
              <dt className={styles.dt}>{t.detail.valueNotes}</dt>
              <dd className={styles.dd}>{localizedValueNotes}</dd>
            </div>
          ) : null}
          {localizedLicenseTerms ? (
            <div className={styles.dlRow}>
              <dt className={styles.dt}>{t.detail.licenseTerms}</dt>
              <dd className={styles.dd}>{localizedLicenseTerms}</dd>
            </div>
          ) : null}
          {selectedValue.source.accessedAt ? (
            <div className={styles.dlRow}>
              <dt className={styles.dt}>{t.detail.accessedAt}</dt>
              <dd className={styles.dd}>{selectedValue.source.accessedAt}</dd>
            </div>
          ) : null}
          {selectedValue.source.url ? (
            <div className={styles.dlRow}>
              <dt className={styles.dt}>{t.detail.sourceUrl}</dt>
              <dd className={styles.dd}>
                <a href={selectedValue.source.url} target="_blank" rel="noopener noreferrer">
                  {selectedValue.source.url}
                </a>
              </dd>
            </div>
          ) : null}
        </dl>
      </section>

      <section className={styles.section} aria-labelledby="nearest-colors-heading">
        <h2 id="nearest-colors-heading" className={styles.sectionTitle}>
          {t.detail.nearestHeading}
        </h2>
        <ul className={styles.nearestGrid}>
          {nearestColors.map((item) => {
            const nearestPrimary = formatColorPrimaryName(item.entry.color, locale);
            return (
              <li key={item.entry.color.id}>
                <Link to={`/dictionary/${item.entry.color.id}`} className={styles.nearestLink}>
                  <ColorSwatch
                    hex={item.entry.preferredValue.calculated.hex}
                    label={t.detail.nearestSwatchAriaLabel(nearestPrimary)}
                    size="sm"
                  />
                  <div>
                    <h3 className={styles.nearestName} translate="no">
                      {nearestPrimary}
                    </h3>
                    <p className={styles.nearestMeta}>
                      <span translate="no">{item.entry.preferredValue.calculated.hex}</span> / ΔE00:{" "}
                      {item.deltaE00.toFixed(2)}
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </article>
  );
}
