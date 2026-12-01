import { useLayoutEffect } from "react";
import { HashRouter, Navigate, Route, Routes, useLocation } from "react-router";
import type { ColorRepository } from "../data/colorRepository";
import { ColorSearchPage } from "../features/color-search/ColorSearchPage";
import { ColorDetailPage } from "../features/dictionary/ColorDetailPage";
import { DictionaryIndexPage } from "../features/dictionary/DictionaryIndexPage";
import type { FavoritesService } from "../features/favorites/favoritesService";
import { HarmonyPage } from "../features/harmony/HarmonyPage";
import { ImageExtractionPage } from "../features/image-extraction/ImageExtractionPage";
import { Palette3DPage } from "../features/palette-3d/Palette3DPage";
import { SavedCollectionPage } from "../features/saved-palettes/SavedCollectionPage";
import type { SavedPalettesService } from "../features/saved-palettes/savedPalettesService";
import type { StorageBackupService } from "../storage/backupService";
import { Layout } from "./Layout";

export interface AppRoutesProps {
  repository: ColorRepository;
  favoritesService?: FavoritesService | null;
  savedPalettesService?: SavedPalettesService | null;
  backupService?: StorageBackupService | null;
  storageError?: string | null;
}

function ScrollToTop() {
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    const rafId = window.requestAnimationFrame(() => {
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [pathname]);

  return null;
}

export function AppRoutes({
  repository,
  favoritesService = null,
  savedPalettesService = null,
  backupService = null,
  storageError = null,
}: AppRoutesProps) {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<ColorSearchPage repository={repository} />} />
          <Route
            path="harmony"
            element={
              <HarmonyPage
                repository={repository}
                favoritesService={favoritesService}
                savedPalettesService={savedPalettesService}
                storageError={storageError}
              />
            }
          />
          <Route path="extract" element={<ImageExtractionPage repository={repository} />} />
          <Route path="palette-3d" element={<Palette3DPage repository={repository} />} />
          <Route path="dictionary" element={<DictionaryIndexPage repository={repository} />} />
          <Route
            path="dictionary/:colorId"
            element={
              <ColorDetailPage
                repository={repository}
                favoritesService={favoritesService}
                storageError={storageError}
              />
            }
          />
          <Route
            path="saved"
            element={
              <SavedCollectionPage
                favoritesService={favoritesService}
                savedPalettesService={savedPalettesService}
                backupService={backupService}
                storageError={storageError}
              />
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </>
  );
}

export function AppRouter(props: AppRoutesProps) {
  return (
    <HashRouter>
      <AppRoutes {...props} />
    </HashRouter>
  );
}
