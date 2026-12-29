import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const root = dirname(fileURLToPath(import.meta.url));

function listRelative(dir, prefix) {
  return readdirSync(dir)
    .sort()
    .map((name) => `${prefix}${name}`);
}

function precachePlugin() {
  return {
    name: "bvakit-precache-sw",
    closeBundle() {
      const dist = join(root, "dist");
      const urls = [
        "./",
        "./index.html",
        "./manifest.webmanifest",
        ...listRelative(join(dist, "assets"), "./assets/"),
        ...listRelative(join(dist, "icons"), "./icons/"),
      ];
      const swPath = join(dist, "sw.js");
      const source = readFileSync(swPath, "utf8");
      if (!source.includes("/* PRECACHE_URLS */")) {
        throw new Error("apps/web/dist/sw.js is missing the PRECACHE_URLS placeholder");
      }
      writeFileSync(
        swPath,
        source.replace("/* PRECACHE_URLS */", urls.map((url) => JSON.stringify(url)).join(", ")),
      );
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [precachePlugin()],
  build: {
    target: "es2022",
    cssMinify: true,
    minify: "esbuild",
    sourcemap: false,
    assetsInlineLimit: 0,
  },
});
