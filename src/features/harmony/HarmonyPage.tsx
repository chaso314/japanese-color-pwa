import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import { ColorPickerDropdown, type ColorPickerOption } from "../../components/ColorPickerDropdown";
import { ColorSwatch } from "../../components/ColorSwatch";
import { ColorValueDisplay } from "../../components/ColorValueDisplay";
import { ErrorState } from "../../components/ErrorState";
import type { ColorRepository, ColorValueWithSource } from "../../data/colorRepository";
import { getReadableTextColor } from "../../domain/color/colorFormatter";
import type { FavoritesService } from "../favorites/favoritesService";
import type { SavedPalettesService } from "../saved-palettes/savedPalettesService";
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
  const [searchParams, setSearchParams] = useSearchParams();
  const baseParam = searchParams.get("base");
  const seed = parseSeed(searchParams.get("seed"));

  const sortedEntries = useMemo(() => {
    return [...repository.getPublishedEntries()].sort((a, b) => {
      const aKey = a.color.reading ?? a.color.name;
      const bKey = b.color.reading ?? b.color.name;
      return aKey.localeCompare(bKey, "ja");
    });
  }, [repository]);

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
            hex: resolvedBaseValue.calculated.hex,
            badge: "別解",
          },
          ...baseOptions,
        ];
      }
    }
    return baseOptions;
  }, [sortedEntries, isSelectedBaseAlternative, resolvedBaseValue, repository]);

  if (!harmonyResult) {
    return (
      <ErrorState
        title="配色基準となる和色が見つかりません"
        message="収録済み和色から基準色を選び直してください。"
      />
    );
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

  const handleToggleFavorite = async (valueWithSource: ColorValueWithSource, colorName: string) => {
    if (!favoritesService) {
      setFeedback({
        type: "error",
        text: storageError ?? "端末内ストレージを利用できないためお気に入りを保存できません。",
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
          ? `${colorName}（${valueWithSource.calculated.hex}）をお気に入りに追加しました`
          : `${colorName}（${valueWithSource.calculated.hex}）をお気に入りから解除しました`,
      });
    } catch (error) {
      setFeedback({
        type: "error",
        text: error instanceof Error ? error.message : "お気に入り保存に失敗しました。",
      });
    }
  };

  const handleSavePalette = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!savedPalettesService) {
      setFeedback({
        type: "error",
        text: storageError ?? "端末内ストレージを利用できないため配色セットを保存できません。",
      });
      return;
    }
    try {
      const saved = await savedPalettesService.saveHarmonyPalette(harmonyResult, paletteName);
      setPaletteName("");
      setFeedback({
        type: "ok",
        text: `配色セット「${saved.name}」を保存しました`,
      });
    } catch (error) {
      setFeedback({
        type: "error",
        text: error instanceof Error ? error.message : "配色セットの保存に失敗しました。",
      });
    }
  };

  const baseIsFavorite = favoriteIds.has(harmonyResult.baseValue.value.id);

  return (
    <div className={styles.page}>
      <header>
        <h1 className={styles.heading}>和色配色提案</h1>
        <p className={styles.lead}>
          基準色・+120°・-120°・補色（+180°）の4系統×明度3段階（計12色）を収録済み和色のみから提案します。
        </p>
      </header>

      <section className={styles.basePanel} aria-label="基準色設定と保存">
        <div className={styles.controlsGrid}>
          <div className={styles.field}>
            <span id="harmony-base-label" className={styles.label}>
              基準色を選択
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
              基準色をランダムに変更
            </button>
            <button type="button" className={styles.button} onClick={handleRegenerate}>
              別の候補を再生成
            </button>
            <button
              type="button"
              className={`${styles.button} ${styles.favButton}`}
              aria-pressed={baseIsFavorite}
              onClick={() =>
                void handleToggleFavorite(harmonyResult.baseValue, harmonyResult.baseColor.name)
              }
            >
              {baseIsFavorite ? "★ 基準色をお気に入り済み" : "☆ 基準色をお気に入り登録"}
            </button>
          </div>
        </div>

        <div className={styles.baseTop}>
          <ColorSwatch
            hex={harmonyResult.baseValue.calculated.hex}
            label={`基準色 ${harmonyResult.baseColor.name}の色見本`}
            size="lg"
          />
          <div className={styles.baseMeta}>
            <div className={styles.baseTitleRow}>
              <h2 className={styles.baseName}>{harmonyResult.baseColor.name}</h2>
              <span className={styles.baseSub}>
                H: {Math.round(harmonyResult.raw.baseHue)}° / C*ab:{" "}
                {harmonyResult.raw.baseChroma.toFixed(1)}
              </span>
            </div>
            <p className={styles.baseSub}>
              出典：{harmonyResult.baseValue.source.title}（
              {harmonyResult.baseValue.value.role === "preferred" ? "代表値" : "別解"}）
            </p>
            <ColorValueDisplay calculated={harmonyResult.baseValue.calculated} />
          </div>
        </div>

        <form className={styles.saveForm} onSubmit={(event) => void handleSavePalette(event)}>
          <label htmlFor="palette-name-input" className={styles.label} style={{ width: "100%" }}>
            配色セットをローカル保存
          </label>
          <input
            id="palette-name-input"
            type="text"
            className={styles.input}
            value={paletteName}
            onChange={(event) => setPaletteName(event.target.value)}
            placeholder={`例: ${harmonyResult.baseColor.name}のプレゼン配色（空欄で自動命名）`}
          />
          <button type="submit" className={`${styles.button} ${styles.primaryButton}`}>
            配色を保存
          </button>
        </form>

        {harmonyResult.raw.baseReliability !== "reliable" ? (
          <div className={styles.noticeBox} role="note">
            {harmonyResult.groups[0]?.referenceNote}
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

      <section aria-label="4系統の配色候補">
        <div className={styles.groupsGrid}>
          {harmonyResult.groups.map((group) => (
            <section key={group.direction} className={styles.groupCard}>
              <header className={styles.groupHeader}>
                <h2 className={styles.groupTitle}>{getDirectionLabel(group.direction)}</h2>
                <p className={styles.groupMeta}>
                  {group.targetHue !== undefined
                    ? `目標色相: ${Math.round(group.targetHue)}°${group.hueReferenceOnly ? "（参考）" : ""}`
                    : "色相関係は参考（無彩色基準）"}
                </p>
              </header>

              <ul className={styles.slotsList}>
                {group.slots.map((slot) => {
                  if (!slot.resolved) {
                    return (
                      <li key={`${group.direction}-${slot.tier}`} className={styles.slotMissing}>
                        <div className={styles.slotHeader}>
                          <span className={styles.tierBadge}>
                            {getTierLabel(slot.tier)}（L*目標 {slot.targetLightness}）
                          </span>
                          <span>候補不足</span>
                        </div>
                        <span>{slot.missingReason ?? "該当する収録和色が見つかりません"}</span>
                      </li>
                    );
                  }

                  const { color, valueWithSource, candidate } = slot.resolved;
                  const isFav = favoriteIds.has(valueWithSource.value.id);
                  const readableTextColor = getReadableTextColor(valueWithSource.calculated.rgb);
                  const cardTone = readableTextColor === "#111111" ? "light" : "dark";
                  const surfaceTone = cardTone === "light" ? "on-light" : "on-dark";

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
                            {getTierLabel(slot.tier)}（L*{" "}
                            {Math.round(valueWithSource.calculated.lab.l)}）
                          </span>
                          {candidate.isBaseColor ? (
                            <span className={styles.baseBadge}>基準色</span>
                          ) : null}
                        </div>
                        {!candidate.isBaseColor ? (
                          <button
                            type="button"
                            className={styles.iconFavButton}
                            aria-label={
                              isFav
                                ? `${color.name}をお気に入りから解除`
                                : `${color.name}をお気に入りに追加`
                            }
                            title={isFav ? "お気に入りから解除" : "お気に入りに追加"}
                            aria-pressed={isFav}
                            onClick={() => void handleToggleFavorite(valueWithSource, color.name)}
                          >
                            {isFav ? "★" : "☆"}
                          </button>
                        ) : null}
                      </div>

                      <div className={styles.slotTitleRow}>
                        <Link
                          to={`/dictionary/${color.id}?valueId=${encodeURIComponent(valueWithSource.value.id)}`}
                          className={styles.slotLink}
                        >
                          {color.name}
                        </Link>
                        {color.reading ? (
                          <span className={styles.slotReading}>{color.reading}</span>
                        ) : null}
                      </div>

                      <p className={styles.slotMetrics}>
                        {candidate.hueDistance !== undefined
                          ? `色相差: ${candidate.hueDistance.toFixed(1)}° / `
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
