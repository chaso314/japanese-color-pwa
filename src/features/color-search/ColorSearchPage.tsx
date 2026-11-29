import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ColorSwatch } from "../../components/ColorSwatch";
import type { ColorRepository } from "../../data/colorRepository";
import type { ColorCategory } from "../../data/schemas/colorDataSchema";
import { getCategoryLabel } from "../../utils/colorLabels";
import styles from "./ColorSearchPage.module.css";
import { COLOR_FAMILY_KEYWORDS, searchColors, type ColorFamilyKeyword } from "./searchService";

export interface ColorSearchPageProps {
  repository: ColorRepository;
}

const CATEGORY_OPTIONS: ReadonlyArray<{ value: ColorCategory | "all"; label: string }> = [
  { value: "all", label: "すべて" },
  { value: "traditional", label: "伝統色" },
  { value: "modern", label: "近現代の和色" },
  { value: "common", label: "慣用色" },
];

export function ColorSearchPage({ repository }: ColorSearchPageProps) {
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
        <h1 className={styles.heading}>和色検索</h1>
        <p className={styles.lead}>
          色名・読み・ローマ字・タグ・色系統（赤・青・黄など）・#HEX で収録済み和色を探せます。
        </p>
      </div>

      <section className={styles.controls} aria-label="検索条件">
        <div className={styles.searchRow}>
          <label htmlFor="color-search-input" className={styles.label}>
            キーワード検索
          </label>
          <div className={styles.inputGroup}>
            <input
              id="color-search-input"
              type="search"
              className={styles.input}
              value={query}
              onChange={(event) => handleQueryChange(event.target.value)}
              placeholder="例: 藍色 / あいいろ / aiiro / 染色 / #165E83"
            />
            {query.length > 0 ? (
              <button
                type="button"
                className={styles.clearButton}
                onClick={() => handleQueryChange("")}
              >
                クリア
              </button>
            ) : null}
          </div>
        </div>

        <div className={styles.filterGroup} role="group" aria-label="色系統フィルタ">
          <span className={styles.filterTitle}>色系統</span>
          <div className={styles.chipList}>
            <button
              type="button"
              className={styles.chip}
              aria-pressed={family === "all"}
              onClick={() => setFamily("all")}
            >
              すべて
            </button>
            {COLOR_FAMILY_KEYWORDS.map((keyword) => (
              <button
                key={keyword}
                type="button"
                className={styles.chip}
                aria-pressed={family === keyword}
                onClick={() => setFamily(keyword)}
              >
                {keyword}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.filterGroup} role="group" aria-label="カテゴリフィルタ">
          <span className={styles.filterTitle}>分類</span>
          <div className={styles.chipList}>
            {CATEGORY_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                className={styles.chip}
                aria-pressed={category === option.value}
                onClick={() => setCategory(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className={styles.toolbar}>
        <p className={styles.count}>
          {totalCount}件中 {results.length}件を表示
        </p>
        <div className={styles.randomActions}>
          <button type="button" className={styles.actionButton} onClick={handleShuffle}>
            ランダム表示
          </button>
          {randomSeed !== undefined ? (
            <button
              type="button"
              className={styles.actionButton}
              onClick={() => setRandomSeed(undefined)}
            >
              通常順に戻す
            </button>
          ) : null}
        </div>
      </div>

      {results.length === 0 ? (
        <div className={styles.emptyBox}>
          <p>条件に一致する和色が見つかりませんでした。</p>
          <button type="button" className={styles.actionButton} onClick={handleResetAll}>
            検索条件をリセット
          </button>
        </div>
      ) : (
        <ul className={styles.grid}>
          {results.map((entry) => (
            <li key={entry.color.id}>
              <Link to={`/dictionary/${entry.color.id}`} className={styles.cardLink}>
                <ColorSwatch
                  hex={entry.preferredValue.calculated.hex}
                  label={`${entry.color.name}の色見本`}
                  size="md"
                />
                <div>
                  <div className={styles.cardTitleRow}>
                    <h2 className={styles.colorName}>{entry.color.name}</h2>
                    {entry.allValues.length > 1 ? (
                      <span className={styles.reading}>出典 {entry.allValues.length}件</span>
                    ) : null}
                  </div>
                  {entry.color.reading ? (
                    <p className={styles.reading}>{entry.color.reading}</p>
                  ) : null}
                </div>
                <div className={styles.metaRow}>
                  <span>{getCategoryLabel(entry.color.category)}</span>
                  <span className={styles.hexText}>{entry.preferredValue.calculated.hex}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
