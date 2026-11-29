import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { ColorSwatch } from "../../components/ColorSwatch";
import { ColorValueDisplay } from "../../components/ColorValueDisplay";
import { ErrorState } from "../../components/ErrorState";
import type { ColorRepository } from "../../data/colorRepository";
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
    return (
      <ErrorState
        title="指定された和色が見つかりません"
        message="和色IDが存在しないか、現在公開されていない可能性があります。"
      />
    );
  }

  const { entry, selectedValue } = detail;
  const { color } = entry;
  const isFavorite = favoriteState.valueId === selectedValue.value.id && favoriteState.active;

  const handleSelectValue = (nextValueId: string) => {
    setFavFeedback(null);
    setSearchParams({ valueId: nextValueId }, { replace: true });
  };

  const handleToggleFavorite = async () => {
    if (!favoritesService) {
      setFavFeedback(
        storageError ?? "端末内ストレージを利用できないためお気に入りを保存できません。",
      );
      return;
    }
    try {
      const added = await favoritesService.toggleFavorite(selectedValue, color.name);
      setFavoriteState({ valueId: selectedValue.value.id, active: added });
      setFavFeedback(
        added
          ? `${color.name}（${selectedValue.calculated.hex}）をお気に入りに登録しました`
          : `${color.name}（${selectedValue.calculated.hex}）をお気に入りから解除しました`,
      );
    } catch (error) {
      setFavFeedback(error instanceof Error ? error.message : "お気に入り保存に失敗しました。");
    }
  };

  return (
    <article className={styles.page}>
      <nav className={styles.breadcrumbs} aria-label="パンくず">
        <Link to="/">← 和色検索へ戻る</Link>
        <Link to="/dictionary">和色辞典一覧へ</Link>
      </nav>

      <section className={styles.hero} aria-labelledby="color-detail-heading">
        <ColorSwatch
          hex={selectedValue.calculated.hex}
          label={`${color.name}の色見本（${selectedValue.calculated.hex}）`}
          size="lg"
        />
        <div className={styles.heroMeta}>
          <span className={styles.categoryBadge}>{getCategoryLabel(color.category)}</span>
          <h1 id="color-detail-heading" className={styles.title}>
            {color.name}
          </h1>
          {color.reading || color.romanizedName ? (
            <p className={styles.reading}>
              {[color.reading, color.romanizedName].filter(Boolean).join(" / ")}
            </p>
          ) : null}
          {color.description ? <p className={styles.description}>{color.description}</p> : null}
          {color.origin ? <p className={styles.origin}>由来：{color.origin}</p> : null}
          {color.tags.length > 0 ? (
            <div className={styles.tagList} aria-label="関連タグ">
              {color.tags.map((tag) => (
                <Link key={tag} to={`/?q=${encodeURIComponent(tag)}`} className={styles.tagLink}>
                  #{tag}
                </Link>
              ))}
            </div>
          ) : null}
          <div className={styles.actionBar}>
            <Link
              to={`/harmony?base=${encodeURIComponent(selectedValue.value.id)}`}
              className={styles.harmonyLink}
            >
              この色で配色を提案
            </Link>
            <Link
              to={`/palette-3d?color=${encodeURIComponent(color.id)}`}
              className={styles.favButton}
            >
              3Dパレットで見る
            </Link>
            <button
              type="button"
              className={styles.favButton}
              aria-pressed={isFavorite}
              onClick={() => void handleToggleFavorite()}
            >
              {isFavorite ? "★ お気に入り済み" : "☆ お気に入りに追加"}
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
            出典別の色値（{entry.allValues.length}件）
          </h2>
          <p className={styles.note}>
            出典ごとの色値差を統合・平均化せずに保持しています。切り替えて比較・コピーできます。
          </p>
          <div className={styles.variantList} role="group" aria-label="出典別色値の切り替え">
            {entry.allValues.map((item) => {
              const isSelected = item.value.id === selectedValue.value.id;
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
                    <span className={styles.variantHex}>
                      {item.calculated.hex}（{item.value.role === "preferred" ? "代表値" : "別解"}）
                    </span>
                    <span>{item.source.title}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className={styles.section} aria-labelledby="color-values-heading">
        <h2 id="color-values-heading" className={styles.sectionTitle}>
          色値とコピー
        </h2>
        <ColorValueDisplay calculated={selectedValue.calculated} />
        <p className={styles.note}>
          ※ HEX は歴史的な染料や物理色を完全再現するものではなく、デジタル表示上の近似値です。
        </p>
      </section>

      <section className={styles.section} aria-labelledby="source-meta-heading">
        <h2 id="source-meta-heading" className={styles.sectionTitle}>
          出典・信頼性情報
        </h2>
        <dl className={styles.dl}>
          <div className={styles.dlRow}>
            <dt className={styles.dt}>出典名</dt>
            <dd className={styles.dd}>{selectedValue.source.title}</dd>
          </div>
          {selectedValue.source.author || selectedValue.source.publisher ? (
            <div className={styles.dlRow}>
              <dt className={styles.dt}>著者・発行元</dt>
              <dd className={styles.dd}>
                {[selectedValue.source.author, selectedValue.source.publisher]
                  .filter(Boolean)
                  .join(" / ")}
              </dd>
            </div>
          ) : null}
          <div className={styles.dlRow}>
            <dt className={styles.dt}>信頼性区分</dt>
            <dd className={styles.dd}>{getReliabilityLabel(selectedValue.value.reliability)}</dd>
          </div>
          {selectedValue.value.originalValue ? (
            <div className={styles.dlRow}>
              <dt className={styles.dt}>原記法</dt>
              <dd className={styles.dd}>
                {selectedValue.value.originalValue.format}:{" "}
                {selectedValue.value.originalValue.value}
              </dd>
            </div>
          ) : null}
          {selectedValue.value.conversionNote ? (
            <div className={styles.dlRow}>
              <dt className={styles.dt}>変換注記</dt>
              <dd className={styles.dd}>{selectedValue.value.conversionNote}</dd>
            </div>
          ) : null}
          {selectedValue.value.notes ? (
            <div className={styles.dlRow}>
              <dt className={styles.dt}>色値備考</dt>
              <dd className={styles.dd}>{selectedValue.value.notes}</dd>
            </div>
          ) : null}
          {selectedValue.source.license || selectedValue.source.usageTerms ? (
            <div className={styles.dlRow}>
              <dt className={styles.dt}>ライセンス・利用条件</dt>
              <dd className={styles.dd}>
                {[selectedValue.source.license, selectedValue.source.usageTerms]
                  .filter(Boolean)
                  .join(" — ")}
              </dd>
            </div>
          ) : null}
          {selectedValue.source.accessedAt ? (
            <div className={styles.dlRow}>
              <dt className={styles.dt}>確認日</dt>
              <dd className={styles.dd}>{selectedValue.source.accessedAt}</dd>
            </div>
          ) : null}
          {selectedValue.source.url ? (
            <div className={styles.dlRow}>
              <dt className={styles.dt}>参照URL</dt>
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
          近似和色（CIEDE2000）
        </h2>
        <ul className={styles.nearestGrid}>
          {nearestColors.map((item) => (
            <li key={item.entry.color.id}>
              <Link to={`/dictionary/${item.entry.color.id}`} className={styles.nearestLink}>
                <ColorSwatch
                  hex={item.entry.preferredValue.calculated.hex}
                  label={`${item.entry.color.name}の色見本`}
                  size="sm"
                />
                <div>
                  <h3 className={styles.nearestName}>{item.entry.color.name}</h3>
                  <p className={styles.nearestMeta}>
                    {item.entry.preferredValue.calculated.hex} / ΔE00: {item.deltaE00.toFixed(2)}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}
