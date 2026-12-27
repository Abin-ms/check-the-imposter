import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Cloudflare Pages uses "/" by default. For a GitHub project page, build with:
// GITHUB_PAGES=true npm run build
const base = process.env.GITHUB_PAGES === "true" ? "/check-the-imposter/" : "/";

export default defineConfig({
  plugins: [react()],
  base,
  build: {
    outDir: "dist",
    assetsDir: "assets",
    sourcemap: false
  }
});