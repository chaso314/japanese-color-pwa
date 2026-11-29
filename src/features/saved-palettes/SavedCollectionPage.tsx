import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ColorSwatch } from "../../components/ColorSwatch";
import { ErrorState } from "../../components/ErrorState";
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
          setLoadError(
            error instanceof Error
              ? error.message
              : "保存データの読み込みに失敗しました。検索・辞典・配色提案は引き続き利用できます。",
          );
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [favoritesService, savedPalettesService]);

  const handleRemoveFavorite = async (colorValueId: string) => {
    if (!favoritesService) return;
    try {
      await favoritesService.removeFavorite(colorValueId);
      setFavorites((prev) => prev.filter((item) => item.colorValueId !== colorValueId));
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "削除に失敗しました。");
    }
  };

  const handleRemovePalette = async (paletteId: string) => {
    if (!savedPalettesService) return;
    try {
      await savedPalettesService.removePalette(paletteId);
      setPalettes((prev) => prev.filter((item) => item.id !== paletteId));
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "削除に失敗しました。");
    }
  };

  return (
    <div className={styles.page}>
      <header>
        <h1 className={styles.heading}>お気に入り・保存配色</h1>
        <p className={styles.lead}>
          端末内（IndexedDB）に保存されたお気に入り和色と配色セットを管理します。
        </p>
      </header>

      {loadError ? (
        <ErrorState title="端末内保存を利用できません" message={loadError} showHomeLink={true} />
      ) : null}

      {loading ? <p role="status">保存データを読み込み中...</p> : null}

      <section className={styles.section} aria-labelledby="saved-favorites-heading">
        <h2 id="saved-favorites-heading" className={styles.sectionTitle}>
          お気に入り和色（{favorites.length}件）
        </h2>
        {favorites.length === 0 ? (
          <p className={styles.emptyText}>
            まだお気に入りがありません。和色辞典や配色提案から登録できます。
          </p>
        ) : (
          <ul className={styles.favGrid}>
            {favorites.map((fav) => (
              <li key={fav.colorValueId} className={styles.favCard}>
                <div className={styles.favHeader}>
                  <ColorSwatch hex={fav.hex} label={`${fav.name}の色見本`} size="sm" />
                  <div>
                    <h3 className={styles.favName}>{fav.name}</h3>
                    <p className={styles.favMeta}>{fav.hex}</p>
                  </div>
                </div>
                {fav.isDeprecated ? (
                  <p className={styles.deprecatedNote}>
                    ※ データ更新により現在は非公開または参照外です（保存時スナップショットを表示）
                  </p>
                ) : null}
                <div className={styles.cardActions}>
                  {!fav.isDeprecated ? (
                    <>
                      <Link
                        to={`/dictionary/${fav.colorId}?valueId=${encodeURIComponent(fav.colorValueId)}`}
                        className={styles.linkButton}
                      >
                        辞典を開く
                      </Link>
                      <Link
                        to={`/harmony?base=${encodeURIComponent(fav.colorValueId)}`}
                        className={styles.linkButton}
                      >
                        配色提案
                      </Link>
                    </>
                  ) : null}
                  <button
                    type="button"
                    className={styles.dangerButton}
                    onClick={() => void handleRemoveFavorite(fav.colorValueId)}
                  >
                    削除
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={styles.section} aria-labelledby="saved-palettes-heading">
        <h2 id="saved-palettes-heading" className={styles.sectionTitle}>
          保存した配色セット（{palettes.length}件）
        </h2>
        {palettes.length === 0 ? (
          <p className={styles.emptyText}>
            まだ保存された配色セットがありません。配色提案画面から保存できます。
          </p>
        ) : (
          <ul className={styles.paletteList}>
            {palettes.map((palette) => (
              <li key={palette.id} className={styles.paletteCard}>
                <div className={styles.paletteHeader}>
                  <div>
                    <h3 className={styles.paletteTitle}>{palette.name}</h3>
                    <span className={styles.paletteDate}>
                      基準: {palette.baseName}（{palette.baseHex}） / 保存日:{" "}
                      {palette.createdAt.slice(0, 10)}
                    </span>
                  </div>
                  <div className={styles.cardActions}>
                    {!palette.baseIsDeprecated ? (
                      <Link
                        to={`/harmony?base=${encodeURIComponent(palette.baseColorValueId)}&seed=${palette.seed}`}
                        className={styles.linkButton}
                      >
                        配色画面で開く
                      </Link>
                    ) : null}
                    <button
                      type="button"
                      className={styles.dangerButton}
                      onClick={() => void handleRemovePalette(palette.id)}
                    >
                      削除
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
                            {getDirectionLabel(slot.direction)} / {getTierLabel(slot.tier)}
                          </div>
                          <div>候補不足</div>
                        </li>
                      );
                    }
                    return (
                      <li key={slotKey} className={styles.miniSlot}>
                        <span
                          className={styles.miniColor}
                          style={{ backgroundColor: slot.hex }}
                          aria-hidden="true"
                        />
                        <span className={styles.miniName}>
                          {slot.name}
                          {slot.isDeprecated ? "（非公開）" : ""}
                        </span>
                        <span className={styles.miniHex}>{slot.hex}</span>
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
