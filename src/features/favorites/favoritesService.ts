import type { ColorRepository, ColorValueWithSource } from "../../data/colorRepository";
import { calculateColor } from "../../domain/color/colorConverter";
import type { CalculatedColor } from "../../domain/color/colorTypes";
import type { FavoriteRecord } from "../../storage/database";
import type { FavoritesRepository } from "../../storage/favoritesRepository";

export interface ResolvedFavorite {
  colorValueId: string;
  colorId: string;
  name: string;
  reading?: string;
  romanizedName?: string;
  englishName?: string;
  hex: string;
  calculated: CalculatedColor;
  isDeprecated: boolean;
  createdAt: string;
}

export interface FavoritesService {
  listFavorites(): Promise<readonly ResolvedFavorite[]>;
  isFavorite(colorValueId: string): Promise<boolean>;
  toggleFavorite(valueWithSource: ColorValueWithSource, colorName: string): Promise<boolean>;
  removeFavorite(colorValueId: string): Promise<void>;
}

/**
 * お気に入り操作と、現在データセットとの照合（deprecated 時のスナップショット維持）を提供する。
 */
export function createFavoritesService(
  colorRepo: ColorRepository,
  favoritesRepo: FavoritesRepository,
): FavoritesService {
  return {
    async listFavorites(): Promise<readonly ResolvedFavorite[]> {
      const records = await favoritesRepo.list();
      return records.map((record) => {
        const currentValue = colorRepo.getColorValueById(record.colorValueId);
        const currentColor = colorRepo.getColorById(record.colorId);
        const isActive =
          currentValue !== undefined &&
          currentColor !== undefined &&
          currentColor.status === "published";

        if (isActive) {
          return {
            colorValueId: record.colorValueId,
            colorId: record.colorId,
            name: currentColor.name,
            ...(currentColor.reading !== undefined ? { reading: currentColor.reading } : {}),
            ...(currentColor.romanizedName !== undefined
              ? { romanizedName: currentColor.romanizedName }
              : {}),
            ...(currentColor.englishName !== undefined
              ? { englishName: currentColor.englishName }
              : {}),
            hex: currentValue.calculated.hex,
            calculated: currentValue.calculated,
            isDeprecated: false,
            createdAt: record.createdAt,
          };
        }

        return {
          colorValueId: record.colorValueId,
          colorId: record.colorId,
          name: record.nameSnapshot,
          hex: record.hexSnapshot,
          calculated: calculateColor(record.hexSnapshot),
          isDeprecated: true,
          createdAt: record.createdAt,
        };
      });
    },

    isFavorite: (colorValueId) => favoritesRepo.has(colorValueId),

    toggleFavorite: (valueWithSource, colorName) => {
      const record: FavoriteRecord = {
        colorValueId: valueWithSource.value.id,
        colorId: valueWithSource.value.colorId,
        nameSnapshot: colorName,
        hexSnapshot: valueWithSource.calculated.hex,
        createdAt: new Date().toISOString(),
      };
      return favoritesRepo.toggle(record);
    },

    removeFavorite: (colorValueId) => favoritesRepo.remove(colorValueId),
  };
}
