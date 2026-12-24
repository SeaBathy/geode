import { fileURLToPath } from "node:url";
import preact from "@preact/preset-vite";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig(({ mode }) => ({
  base: "./", // works from any folder, such as GitHub Pages
  resolve: { alias: { "geode-core": fileURLToPath(new URL("../core/build/dist/js/productionLibrary/geode-core.mjs", import.meta.url)) } },
  server: { fs: { allow: [".."] } },
  worker: { format: "es" },
  build: { target: "es2022", chunkSizeWarningLimit: 900 },
  plugins: [
    preact(),
    // Inside the Android app everything is already on the phone.
    mode !== "android" && VitePWA({
      // src/update.ts registers it and decides when a new version takes over.
      registerType: "prompt", injectRegister: false,
      includeAssets: ["icon.svg"],
      manifest: {
        name: "Geode", short_name: "Geode", description: "117 free games in one: arcade, puzzles, words, cards and games to play together. No ads, works offline.", start_url: "./", scope: "./", id: "./",
        display: "standalone", background_color: "#152f2a", theme_color: "#152f2a", categories: ["games"],
        icons: [192, 512].flatMap((s) => [{ src: `icon-${s}.png`, sizes: `${s}x${s}`, type: "image/png" }, { src: `icon-${s}.png`, sizes: `${s}x${s}`, type: "image/png", purpose: "maskable" }]),
      },
      // Everything is stored on the first visit, so the game then works with no connection.
      // A new version takes over as soon as it has downloaded; src/update.ts then reloads the page when no game is open.
      workbox: { globPatterns: ["**/*.{js,css,html,svg,png,webp,ttf,mp3,txt,json}"], maximumFileSizeToCacheInBytes: 4_000_000, skipWaiting: true, clientsClaim: true, cleanupOutdatedCaches: true, importScripts: ["sw-reload.js"] },
    }),
  ],
}));
