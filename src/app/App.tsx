import { useMemo } from "react";
import { ErrorState } from "../components/ErrorState";
import { getDefaultColorRepository, type ColorRepository } from "../data/colorRepository";
import {
  createFavoritesService,
  type FavoritesService,
} from "../features/favorites/favoritesService";
import {
  createSavedPalettesService,
  type SavedPalettesService,
} from "../features/saved-palettes/savedPalettesService";
import { getDefaultDatabase } from "../storage/database";
import { createFavoritesRepository } from "../storage/favoritesRepository";
import { createPalettesRepository } from "../storage/palettesRepository";
import { ThemeProvider } from "./providers/ThemeProvider";
import { AppRouter } from "./router";

export interface AppProps {
  repository?: ColorRepository;
  favoritesService?: FavoritesService | null;
  savedPalettesService?: SavedPalettesService | null;
  storageError?: string | null;
}

export function App({
  repository,
  favoritesService,
  savedPalettesService,
  storageError,
}: AppProps) {
  const repositoryState = useMemo(() => {
    if (repository) {
      return { repository, error: null };
    }
    try {
      return { repository: getDefaultColorRepository(), error: null };
    } catch (error) {
      return {
        repository: null,
        error: error instanceof Error ? error.message : "和色データの読み込みに失敗しました。",
      };
    }
  }, [repository]);

  const storageState = useMemo(() => {
    if (favoritesService !== undefined || savedPalettesService !== undefined) {
      return {
        favoritesService: favoritesService ?? null,
        savedPalettesService: savedPalettesService ?? null,
        storageError: storageError ?? null,
      };
    }
    if (!repositoryState.repository) {
      return {
        favoritesService: null,
        savedPalettesService: null,
        storageError: null,
      };
    }
    try {
      const db = getDefaultDatabase();
      return {
        favoritesService: createFavoritesService(
          repositoryState.repository,
          createFavoritesRepository(db),
        ),
        savedPalettesService: createSavedPalettesService(
          repositoryState.repository,
          createPalettesRepository(db),
        ),
        storageError: null,
      };
    } catch (error) {
      return {
        favoritesService: null,
        savedPalettesService: null,
        storageError:
          error instanceof Error
            ? error.message
            : "端末内ストレージ（IndexedDB）を利用できません。",
      };
    }
  }, [repositoryState.repository, favoritesService, savedPalettesService, storageError]);

  return (
    <ThemeProvider>
      {repositoryState.repository ? (
        <AppRouter
          repository={repositoryState.repository}
          favoritesService={storageState.favoritesService}
          savedPalettesService={storageState.savedPalettesService}
          storageError={storageState.storageError}
        />
      ) : (
        <main style={{ maxWidth: 720, margin: "2rem auto", padding: "0 1rem" }}>
          <ErrorState
            title="和色データセットの検証エラー"
            message={repositoryState.error ?? "不明なエラーが発生しました。"}
            showHomeLink={false}
          />
        </main>
      )}
    </ThemeProvider>
  );
}
