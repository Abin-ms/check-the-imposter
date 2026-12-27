# Check the Imposter

A free, open-source, ad-free Instagram follower comparison tool. It reads only the Instagram **Download your information** export and processes it entirely in your browser.

> **Privacy:** your files never leave your device. There is no backend, database, analytics, advertising, login form, or Instagram API integration.

This independent project is not affiliated with Instagram or Meta.

## Features

- Import one Instagram ZIP, or individual `followers_1.json` / `followers_2.json` / `following.json` files.
- Drag and drop support.
- Merge multiple follower JSON files and remove duplicate usernames.
- Compare not-following-back, fans, and mutuals.
- Search, A–Z sorting, and followed-date sorting when timestamps exist.
- CSV export for each result list.
- Pagination (50 accounts per page).
- PWA manifest and service worker for offline app-shell use.
- No user data is saved to local storage or sent over the network.

## Requirements

- Node.js 18+ and npm.
- A modern browser.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. To make a production build:

```bash
npm run build
npm run preview
```

The generated static site is in `dist/`.

## Instagram export instructions

Instagram's interface can change slightly. The intended route is:

1. Open Instagram and go to **Accounts Center**.
2. Select **Your information and permissions**.
3. Choose **Download your information**.
4. Select **Some of your information**.
5. Select **Followers and following**.
6. Choose **Download to device**.
7. Set the date range to **All time** and format to **JSON**.
8. Request and download the ZIP when Instagram makes it available.
9. Upload the ZIP directly here; do not extract it. Alternatively, select every `followers_*.json` file plus `following.json`.

Choose JSON, not HTML. The app displays a specific hint when it detects HTML.

## Deploy free

### Cloudflare Pages (primary)

1. Push this repository to GitHub.
2. In Cloudflare, open **Workers & Pages** → **Create** → **Pages** → connect the repository.
3. Set build command to `npm run build`.
4. Set build output directory to `dist`.
5. Leave the `GITHUB_PAGES` environment variable unset (Vite's base defaults to `/`).
6. Deploy. No server-side functions or paid services are required.

### GitHub Pages (project sub-path)

This repository's Vite config supports the project sub-path `/check-the-imposter/`.

1. In repository settings, enable GitHub Pages using **GitHub Actions**.
2. Add a workflow that installs dependencies, builds with `GITHUB_PAGES=true`, and publishes `dist/`.
3. The resulting site is served from `https://USERNAME.github.io/check-the-imposter/`.

Example `.github/workflows/deploy.yml`:

```yaml
name: Deploy to GitHub Pages
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: true
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
      - run: npm install
      - run: npm run build
        env:
          GITHUB_PAGES: "true"
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist
  deploy:
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    needs: build
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

If you rename the GitHub repository, update the `base` value in `vite.config.js` to match its project path.

## Privacy and security notes

- Files are read in memory with JSZip; ZIP contents are not extracted to disk.
- The importer enforces a 100 MB per-file limit, a 250 MB total selection limit, and checks selected ZIP entries' declared expanded sizes before decompression.
- The service worker caches same-origin GET responses used by the static app. It never receives selected `File` objects or result data.
- The app does not save results to local storage.
- Instagram profile links are opened only when the user clicks them.
- The app does not ask for credentials, scrape Instagram, call Instagram's API, or automate account actions.

The service worker caches same-origin static resources to support offline use. If you add external assets later, self-host them for a fully offline experience.

## Sample data and manual tests

Use the files in `samples/`. Select `followers_1.json`, `followers_2.json`, and `following.json` together.

Expected sample results:
- Followers: 4 unique accounts (`alice`, `charlie`, `duplicate`, `diana`).
- Following: 4 unique accounts (`alice`, `bob`, `charlie`, `duplicate`).
- Not following back: `bob` (1).
- Fans: `diana` (1).
- Mutuals: `alice`, `charlie`, `duplicate` (3).

Test cases:

1. **Empty recognized lists:** valid `[]` follower and following files produce three empty result lists.
2. **Duplicates:** duplicate usernames across follower files count only once.
3. **Large account / multiple parts:** select `followers_1.json`, `followers_2.json`, etc. with `following.json`; verify all parts are merged.
4. **Wrong format:** upload an HTML file renamed `.json`; expect an HTML/JSON format hint.
5. **Malformed JSON:** expect a readable invalid JSON message.
6. **Missing part:** omit `following.json`; expect an instruction to select it.
7. **ZIP import:** ZIP the sample JSON files with their expected filenames and upload the ZIP.
8. **Pagination and search:** use a list with more than 50 accounts; search and page through results.
9. **CSV:** export each tab and confirm header, usernames, URLs, and timestamps.
10. **Privacy/offline:** use browser developer tools to verify no upload request occurs; load once, then reopen offline.

## Future improvements

- Optional comparison between two dated exports to identify newly followed and unfollowed accounts.
- Opt-in local-only saved snapshots with a clear delete-all control.
- Malayalam and Hindi translations.
- A keep/star list stored only when explicitly enabled.
- More robust export-schema fixtures as Instagram evolves.
- Automated unit tests and browser-based end-to-end tests.

## Licence

MIT. See [LICENSE](./LICENSE).
