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
import { LocaleProvider } from "./providers/LocaleProvider";
import { useLocale } from "../hooks/useLocale";
import { AppRouter } from "./router";

export interface AppProps {
  repository?: ColorRepository;
  favoritesService?: FavoritesService | null;
  savedPalettesService?: SavedPalettesService | null;
  storageError?: string | null;
}

function AppContent({
  repository,
  favoritesService,
  savedPalettesService,
  storageError,
}: AppProps) {
  const { t } = useLocale();

  const repositoryState = useMemo(() => {
    if (repository) {
      return { repository, error: null };
    }
    try {
      return { repository: getDefaultColorRepository(), error: null };
    } catch (error) {
      return {
        repository: null,
        error: error instanceof Error ? error.message : t.app.datasetLoadErrorDefault,
      };
    }
  }, [repository, t.app.datasetLoadErrorDefault]);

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
        storageError: error instanceof Error ? error.message : t.app.storageUnavailableDefault,
      };
    }
  }, [
    repositoryState.repository,
    favoritesService,
    savedPalettesService,
    storageError,
    t.app.storageUnavailableDefault,
  ]);

  return repositoryState.repository ? (
    <AppRouter
      repository={repositoryState.repository}
      favoritesService={storageState.favoritesService}
      savedPalettesService={storageState.savedPalettesService}
      storageError={storageState.storageError}
    />
  ) : (
    <main style={{ maxWidth: 720, margin: "2rem auto", padding: "0 1rem" }}>
      <ErrorState
        title={t.app.datasetValidationErrorTitle}
        message={repositoryState.error ?? t.app.unknownError}
        showHomeLink={false}
      />
    </main>
  );
}

export function App(props: AppProps) {
  return (
    <ThemeProvider>
      <LocaleProvider>
        <AppContent {...props} />
      </LocaleProvider>
    </ThemeProvider>
  );
}
