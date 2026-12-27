# Check the Imposter

A free, open-source, ad-free website for comparing the followers and following lists in your own Instagram **Download your information** export.

## Privacy and use

Your files never leave your device. The app has no backend, database, analytics, advertising, login form, Instagram API integration, scraping, or automated account actions. Files are read locally by a dedicated Web Worker and are not stored after the page is closed. The service worker caches only this app's static build files; it does not handle file uploads or result data. Profile links open Instagram only when you click them.

This independent project is not affiliated with Instagram or Meta. It does not use Instagram logos. Use only your own export and follow Instagram's terms when using Instagram.

## Import limits and file handling

- Individual JSON input: at most **100 MB per file**.
- Selected files: at most **100 files** and **250 MB total**. Duplicate or same-named selections are rejected.
- ZIP input: one ZIP by itself, at most **50 MB**.
- ZIP central directory: at most **2,000 entries**; at most **100 matching follower/following JSON entries**.
- ZIP expanded data: at most **100 MB per selected entry and 100 MB total**, measured from actual decompressor output, not ZIP metadata.
- The ZIP reader scans the central directory and streams only `followers_*.json` and `following.json` directly under `connections/followers_and_following/`. Other entries are not decompressed. Absolute paths, backslashes, and `.` / `..` path segments are rejected. Stored and DEFLATE ZIP entries are supported.

Set comparison is case-insensitive and removes duplicates, retaining the newest available timestamp. Instagram may change its export structure; unrecognized files are rejected with an error.

## Features

- ZIP or individual `followers_*.json` and `following.json` import.
- Drag and drop, import progress, and clear validation errors.
- Not following back, fans, and mutuals lists.
- Search, alphabetical sorting, and followed-date sorting when timestamps exist.
- CSV export with spreadsheet formula-prefix protection.
- Pagination (50 accounts per page).
- PWA install and offline app-shell support with a user-approved update prompt.
- Responsive light and dark themes.

## Run locally

Requirements: Node.js 20+ and npm.

```sh
npm ci
npm run dev
```

Run tests and make a production build:

```sh
npm test
npm run build
npm run preview
```

For a GitHub Pages build from Windows PowerShell or Command Prompt, use the cross-platform npm script:

```sh
npm run build:github-pages
```

Tests exercise the production importer, malicious and malformed input, ZIP decompression limits, prototype/XSS-style data, set logic, and CSV export. CI runs tests and a production dependency audit before building.

## Deploy

The site is static and needs no paid backend or service. Cloudflare Pages is the recommended host because it serves the security response headers in `public/_headers`.

### Cloudflare Pages

1. Connect the repository.
2. Set build command to `npm ci && npm test && npm audit --omit=dev --audit-level=high && npm run build` (the GitHub Actions workflow runs these checks too).
3. Set output directory to `dist`.
4. Leave `GITHUB_PAGES` unset so the app uses `/`.

### GitHub Pages

The workflow in `.github/workflows/deploy.yml` builds for `/check-the-imposter/` and deploys after tests and audit pass. Enable GitHub Pages with GitHub Actions in repository settings. If the repository name changes, update `base` in `vite.config.js`.

GitHub Pages does not let this repository configure response headers. `index.html` includes CSP and Referrer-Policy meta fallbacks, but meta tags cannot set `frame-ancestors` or `X-Content-Type-Options`. Use Cloudflare Pages as the primary host when those headers are required.

## Security headers and PWA behavior

Cloudflare Pages and Netlify read `public/_headers`. The policy allows same-origin scripts, styles, workers, assets, and the manifest; it does not use `unsafe-inline`. The module Web Worker and service worker are same-origin, so `worker-src 'self'` is sufficient; `blob:` is allowed only for local image/data resource types in case browser-generated assets are used. No user file or result is placed in Cache Storage.

The build generates one versioned `sw.js` from the exact output files, including hashed JavaScript and CSS, HTML, manifest, and icons. Install completes only after the full precache succeeds. Navigation is network-first with a cached HTML fallback. Hashed static assets are served from the versioned cache. A new worker waits until the user selects **Reload** in the update prompt, then removes only older caches with this app's cache prefix.

## Tests and sample data

Run `npm test`. Fake sample files are in `samples/fake-demo/`, and `samples/fake-instagram-export.zip` is a ready-to-import ZIP. Expected demo results are `demo_bob` (not following back), `demo_diana` (fan), and `demo_alice` / `demo_charlie` (mutuals). These are fictional test accounts; do not use them as real profile links.

## Rollback

Keep the last known-good deployment artifact. GitHub Actions retains its uploaded Pages artifact according to the repository's artifact-retention setting; redeploy that artifact from the Actions run, or revert the deployment commit and rerun the workflow. For Cloudflare Pages, select the prior successful deployment in the dashboard and roll back to it. After rollback, verify the site loads and the matching service-worker version is active.

## License

MIT. See [LICENSE](./LICENSE) and [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
