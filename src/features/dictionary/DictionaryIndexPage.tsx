import { useMemo } from "react";
import { Link } from "react-router";
import { ColorSwatch } from "../../components/ColorSwatch";
import type { ColorRepository } from "../../data/colorRepository";
import { useLocale } from "../../hooks/useLocale";
import { formatColorPrimaryName, formatColorSecondaryName } from "../../i18n/colorDisplay";
import { getCategoryLabel } from "../../utils/colorLabels";
import styles from "./DictionaryIndexPage.module.css";

export interface DictionaryIndexPageProps {
  repository: ColorRepository;
}

export function DictionaryIndexPage({ repository }: DictionaryIndexPageProps) {
  const { locale, t } = useLocale();

  const entries = useMemo(() => {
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

  const counts = useMemo(() => {
    let traditional = 0;
    let modern = 0;
    let common = 0;
    for (const entry of entries) {
      if (entry.color.category === "traditional") traditional += 1;
      if (entry.color.category === "modern") modern += 1;
      if (entry.color.category === "common") common += 1;
    }
    return { total: entries.length, traditional, modern, common };
  }, [entries]);

  return (
    <div className={styles.page}>
      <header>
        <h1 className={styles.heading}>{t.dictionary.heading}</h1>
        <p className={styles.lead}>{t.dictionary.lead}</p>
      </header>

      <div className={styles.summary} aria-label={t.dictionary.summaryAriaLabel}>
        <span className={styles.summaryBadge}>{t.dictionary.totalCount(counts.total)}</span>
        <span className={styles.summaryBadge}>
          {t.dictionary.traditionalCount(counts.traditional)}
        </span>
        <span className={styles.summaryBadge}>{t.dictionary.modernCount(counts.modern)}</span>
        <span className={styles.summaryBadge}>{t.dictionary.commonCount(counts.common)}</span>
      </div>

      <ul className={styles.list}>
        {entries.map((entry) => {
          const primaryName = formatColorPrimaryName(entry.color, locale);
          const secondaryName = formatColorSecondaryName(entry.color, locale);
          return (
            <li key={entry.color.id}>
              <Link to={`/dictionary/${entry.color.id}`} className={styles.itemLink}>
                <ColorSwatch
                  hex={entry.preferredValue.calculated.hex}
                  label={t.dictionary.swatchAriaLabel(primaryName)}
                  size="sm"
                />
                <div className={styles.info}>
                  <h2 className={styles.name} translate="no">
                    {primaryName}
                  </h2>
                  <p className={styles.meta}>
                    {secondaryName ? `${secondaryName} ・ ` : ""}
                    {getCategoryLabel(entry.color.category, locale)}
                  </p>
                </div>
                <span className={styles.hex} translate="no">
                  {entry.preferredValue.calculated.hex}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
