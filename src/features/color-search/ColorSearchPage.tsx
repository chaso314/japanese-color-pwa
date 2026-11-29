import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ColorSwatch } from "../../components/ColorSwatch";
import type { ColorRepository } from "../../data/colorRepository";
import type { ColorCategory } from "../../data/schemas/colorDataSchema";
import { useLocale } from "../../hooks/useLocale";
import { formatColorPrimaryName, formatColorSecondaryName } from "../../i18n/colorDisplay";
import { getCategoryLabel } from "../../utils/colorLabels";
import styles from "./ColorSearchPage.module.css";
import { COLOR_FAMILY_KEYWORDS, searchColors, type ColorFamilyKeyword } from "./searchService";

export interface ColorSearchPageProps {
  repository: ColorRepository;
}

const CATEGORY_VALUES: ReadonlyArray<ColorCategory | "all"> = [
  "all",
  "traditional",
  "modern",
  "common",
];

export function ColorSearchPage({ repository }: ColorSearchPageProps) {
  const { locale, t } = useLocale();
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get("q") ?? "";

  const [family, setFamily] = useState<ColorFamilyKeyword | "all">("all");
  const [category, setCategory] = useState<ColorCategory | "all">("all");
  const [randomSeed, setRandomSeed] = useState<number | undefined>(undefined);

  const totalCount = repository.getPublishedEntries().length;

  const results = useMemo(() => {
    const filter =
      randomSeed !== undefined
        ? { query, family, category, randomSeed }
        : { query, family, category };
    return searchColors(repository, filter);
  }, [repository, query, family, category, randomSeed]);

  const handleQueryChange = (nextValue: string) => {
    if (nextValue.length > 0) {
      setSearchParams({ q: nextValue }, { replace: true });
    } else if (searchParams.has("q")) {
      setSearchParams({}, { replace: true });
    }
  };

  const handleShuffle = () => {
    const nextSeed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
    setRandomSeed(nextSeed);
  };

  const handleResetAll = () => {
    setFamily("all");
    setCategory("all");
    setRandomSeed(undefined);
    if (searchParams.has("q")) {
      setSearchParams({}, { replace: true });
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <h1 className={styles.heading}>{t.search.heading}</h1>
        <p className={styles.lead}>{t.search.lead}</p>
      </div>

      <section className={styles.controls} aria-label={t.search.controlsAriaLabel}>
        <div className={styles.searchRow}>
          <label htmlFor="color-search-input" className={styles.label}>
            {t.search.keywordLabel}
          </label>
          <div className={styles.inputGroup}>
            <input
              id="color-search-input"
              type="search"
              className={styles.input}
              value={query}
              onChange={(event) => handleQueryChange(event.target.value)}
              placeholder={t.search.keywordPlaceholder}
            />
            {query.length > 0 ? (
              <button
                type="button"
                className={styles.clearButton}
                onClick={() => handleQueryChange("")}
              >
                {t.search.clearButton}
              </button>
            ) : null}
          </div>
        </div>

        <div
          className={styles.filterGroup}
          role="group"
          aria-label={t.search.familyFilterAriaLabel}
        >
          <span className={styles.filterTitle}>{t.search.familyFilterTitle}</span>
          <div className={styles.chipList}>
            <button
              type="button"
              className={styles.chip}
              aria-pressed={family === "all"}
              onClick={() => setFamily("all")}
            >
              {t.search.allFamily}
            </button>
            {COLOR_FAMILY_KEYWORDS.map((keyword) => (
              <button
                key={keyword}
                type="button"
                className={styles.chip}
                aria-pressed={family === keyword}
                onClick={() => setFamily(keyword)}
              >
                {t.colorFamilies[keyword]}
              </button>
            ))}
          </div>
        </div>

        <div
          className={styles.filterGroup}
          role="group"
          aria-label={t.search.categoryFilterAriaLabel}
        >
          <span className={styles.filterTitle}>{t.search.categoryFilterTitle}</span>
          <div className={styles.chipList}>
            {CATEGORY_VALUES.map((catValue) => (
              <button
                key={catValue}
                type="button"
                className={styles.chip}
                aria-pressed={category === catValue}
                onClick={() => setCategory(catValue)}
              >
                {catValue === "all" ? t.search.allCategory : getCategoryLabel(catValue, locale)}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className={styles.toolbar}>
        <p className={styles.count}>{t.search.countSummary(totalCount, results.length)}</p>
        <div className={styles.randomActions}>
          <button type="button" className={styles.actionButton} onClick={handleShuffle}>
            {t.search.randomOrder}
          </button>
          {randomSeed !== undefined ? (
            <button
              type="button"
              className={styles.actionButton}
              onClick={() => setRandomSeed(undefined)}
            >
              {t.search.restoreOrder}
            </button>
          ) : null}
        </div>
      </div>

      {results.length === 0 ? (
        <div className={styles.emptyBox}>
          <p>{t.search.emptyMessage}</p>
          <button type="button" className={styles.actionButton} onClick={handleResetAll}>
            {t.search.resetFilters}
          </button>
        </div>
      ) : (
        <ul className={styles.grid}>
          {results.map((entry) => {
            const primaryName = formatColorPrimaryName(entry.color, locale);
            const secondaryName = formatColorSecondaryName(entry.color, locale);
            return (
              <li key={entry.color.id}>
                <Link to={`/dictionary/${entry.color.id}`} className={styles.cardLink}>
                  <ColorSwatch
                    hex={entry.preferredValue.calculated.hex}
                    label={t.search.swatchAriaLabel(primaryName)}
                    size="md"
                  />
                  <div>
                    <div className={styles.cardTitleRow}>
                      <h2 className={styles.colorName} translate="no">
                        {primaryName}
                      </h2>
                      {entry.allValues.length > 1 ? (
                        <span className={styles.reading}>
                          {t.search.sourceCountBadge(entry.allValues.length)}
                        </span>
                      ) : null}
                    </div>
                    {secondaryName ? <p className={styles.reading}>{secondaryName}</p> : null}
                  </div>
                  <div className={styles.metaRow}>
                    <span>{getCategoryLabel(entry.color.category, locale)}</span>
                    <span className={styles.hexText} translate="no">
                      {entry.preferredValue.calculated.hex}
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
