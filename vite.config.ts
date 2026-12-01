import { readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

const datasetVersion = JSON.parse(
  readFileSync(new URL("./src/data/dataset-version.json", import.meta.url), "utf-8"),
) as { version: string };

export default defineConfig(({ command, mode, isPreview }) => {
  const base =
    command === "build" || isPreview
      ? (process.env["VITE_BASE_PATH"] ?? "/japanese-color-pwa/")
      : "/";
  const cacheId = `japanese-color-pwa-v${datasetVersion.version}`;

  return {
    base,
    plugins: [
      react(),
      VitePWA({
        disable: mode === "test",
        registerType: "prompt",
        includeAssets: [
          "icon.svg",
          "apple-touch-icon.png",
          "pwa-192x192.png",
          "pwa-512x512.png",
          "pwa-maskable-512x512.png",
        ],
        manifest: {
          name: "和色パレット",
          short_name: "和色",
          description:
            "日本の伝統色・近現代の和色・慣用色を検索し、和色だけの配色を提案するWebアプリ",
          lang: "ja",
          display: "standalone",
          background_color: "#faf9f6",
          theme_color: "#165E83",
          start_url: base,
          scope: base,
          icons: [
            {
              src: "pwa-192x192.png",
              sizes: "192x192",
              type: "image/png",
              purpose: "any",
            },
            {
              src: "pwa-512x512.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "any",
            },
            {
              src: "pwa-maskable-512x512.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "maskable",
            },
          ],
        },
        workbox: {
          cacheId,
          globPatterns: ["**/*.{js,css,html,svg,png,ico,json,woff2}"],
          cleanupOutdatedCaches: true,
          clientsClaim: false,
          skipWaiting: false,
          navigateFallback: "index.html",
        },
      }),
    ],
    build: {
      chunkSizeWarningLimit: 600,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: "vendor-react",
                test: /node_modules[/\\](?:react|react-dom|react-router|scheduler)[/\\]/,
                priority: 40,
              },
              {
                name: "vendor-three",
                test: /node_modules[/\\]three[/\\]/,
                priority: 35,
              },
              {
                name: "vendor-color",
                test: /node_modules[/\\]colorjs\.io[/\\]/,
                priority: 30,
              },
              {
                name: "vendor-zod",
                test: /node_modules[/\\]zod[/\\]/,
                priority: 25,
              },
              {
                name: "vendor-dexie",
                test: /node_modules[/\\]dexie[/\\]/,
                priority: 20,
              },
              {
                name: "data-colors",
                test: /src[/\\]data[/\\](?:colors|sources|dataset-version)\.json$/,
                priority: 15,
              },
              {
                name: "data-color-values",
                test: /src[/\\]data[/\\]color-values\.json$/,
                priority: 15,
              },
            ],
          },
        },
      },
    },
  };
});
