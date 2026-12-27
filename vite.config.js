import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

// Cloudflare Pages uses "/" by default. For a GitHub project page, build with:
// GITHUB_PAGES=true npm run build
const base = process.env.GITHUB_PAGES === "true" ? "/check-the-imposter/" : "/";

export default defineConfig({
  base,
  plugins: [react(), {
    name: "remove-production-csp-meta-in-dev",
    transformIndexHtml: {
      order: "pre",
      handler(html, context) {
        if (!context.server) return html;
        return html.replace(/<meta\s+http-equiv=["']Content-Security-Policy["'][^>]*>\s*/i, "");
      }
    }
  }, {
    name: "generate-versioned-service-worker",
    apply: "build",
    async closeBundle() {
      const root = path.resolve("dist");
      const files = [];
      async function visit(dir, prefix = "") {
        for (const item of await readdir(dir, { withFileTypes: true })) {
          const relative = prefix ? `${prefix}/${item.name}` : item.name;
          if (item.isDirectory()) await visit(path.join(dir, item.name), relative);
          // Cloudflare consumes _headers as deployment metadata and does not serve it.
          else if (relative !== "sw.js" && relative !== "_headers") files.push(relative);
        }
      }
      await visit(root);
      files.sort();
      const digest = createHash("sha256");
      for (const file of files) digest.update(file).update(await readFile(path.join(root, file)));
      const version = digest.digest("hex").slice(0, 16);
      const source = `const PREFIX = "check-the-imposter:";
const CACHE = PREFIX + ${JSON.stringify(version)};
const SHELL = ${JSON.stringify(files.map((file) => `./${file}`))};
self.addEventListener("install", event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL))));
self.addEventListener("activate", event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim())));
self.addEventListener("message", event => { if (event.data === "ACTIVATE_UPDATE") self.skipWaiting(); });
self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  const cacheableAsset = request.destination === "script" || request.destination === "style" || request.destination === "image" || request.destination === "font" || request.destination === "worker";
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).then(response => { if (response.ok) caches.open(CACHE).then(cache => cache.put("./index.html", response.clone())); return response; }).catch(async () => (await caches.open(CACHE)).match("./index.html")));
  } else if (cacheableAsset) {
    event.respondWith(caches.open(CACHE).then(cache => cache.match(request).then(cached => cached || fetch(request))));
  }
});`;
      await writeFile(path.join(root, "sw.js"), source);
    }
  }],
  build: {
    outDir: "dist",
    assetsDir: "assets",
    sourcemap: false
  }
});
