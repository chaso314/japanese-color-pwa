import { useMemo } from "react";
import { Link } from "react-router";
import { ColorSwatch } from "../../components/ColorSwatch";
import type { ColorRepository } from "../../data/colorRepository";
import { getCategoryLabel } from "../../utils/colorLabels";
import styles from "./DictionaryIndexPage.module.css";

export interface DictionaryIndexPageProps {
  repository: ColorRepository;
}

export function DictionaryIndexPage({ repository }: DictionaryIndexPageProps) {
  const entries = useMemo(() => {
    return [...repository.getPublishedEntries()].sort((a, b) => {
      const aKey = a.color.reading ?? a.color.name;
      const bKey = b.color.reading ?? b.color.name;
      return aKey.localeCompare(bKey, "ja");
    });
  }, [repository]);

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
        <h1 className={styles.heading}>和色辞典</h1>
        <p className={styles.lead}>
          収録和色の一覧（読み順）です。各色を選択すると由来・出典・複数出典の色値差・近似色を確認できます。
        </p>
      </header>

      <div className={styles.summary} aria-label="収録件数サマリ">
        <span className={styles.summaryBadge}>合計 {counts.total}色</span>
        <span className={styles.summaryBadge}>伝統色 {counts.traditional}色</span>
        <span className={styles.summaryBadge}>近現代の和色 {counts.modern}色</span>
        <span className={styles.summaryBadge}>慣用色 {counts.common}色</span>
      </div>

      <ul className={styles.list}>
        {entries.map((entry) => (
          <li key={entry.color.id}>
            <Link to={`/dictionary/${entry.color.id}`} className={styles.itemLink}>
              <ColorSwatch
                hex={entry.preferredValue.calculated.hex}
                label={`${entry.color.name}の色見本`}
                size="sm"
              />
              <div className={styles.info}>
                <h2 className={styles.name}>{entry.color.name}</h2>
                <p className={styles.meta}>
                  {entry.color.reading ? `${entry.color.reading} ・ ` : ""}
                  {getCategoryLabel(entry.color.category)}
                </p>
              </div>
              <span className={styles.hex}>{entry.preferredValue.calculated.hex}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
