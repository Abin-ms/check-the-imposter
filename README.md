# Find That Unfollower

Find That Unfollower compares the followers and following lists from your Instagram information export. It identifies accounts that do not follow you back, accounts that follow you but you do not follow, and mutual followers.

## Features

- Import a supported Instagram JSON export or a ZIP export directly.
- Import split `followers_*.json` files together with `following.json`.
- View not following back, fans, and mutual followers.
- Search and sort account lists, paginate results, and export CSV files.
- Mark accounts to keep and export a filtered plain-text queue for manual unfollowing.
- Installable PWA with offline app shell, responsive themes, and file size and format validation.

## Privacy

Instagram export files are processed locally in your browser by the application. No Instagram login is required, and the project has no processing backend, Instagram API integration, scraping, analytics, or tracking. The application does not intentionally upload selected files to a server. Profile links contact Instagram only when you choose to open one.

## Manual queue helper

On **Not following back**, mark accounts to keep and choose **Export for queue** to download usernames matching the current search. The optional Tampermonkey userscript opens the next profile only after you click Instagram's **Unfollow** button yourself. It does not click for you or automate unfollowing. See [the queue helper guide](docs/queue-helper.md) for installation and use. Unfollowing many accounts quickly, even by hand, can trigger Instagram "action blocked" limits. Use small batches and stop if a warning appears. Use is at your own risk. This project is not affiliated with Instagram or Meta.

## Download Instagram data

In Instagram Accounts Center, open **Your information and permissions**, choose **Download your information**, and request a download. Select **JSON** format and include your followers and following information. Download and extract the export, then select the relevant JSON files in the app; supported ZIP exports can be imported directly.

## How to use

Choose one supported ZIP file, or select `following.json` and every available `followers_*.json` file. The results show:

- **Not following back:** accounts you follow that do not follow you.
- **Fans:** accounts that follow you but that you do not follow.
- **Mutuals:** accounts you follow that also follow you.

## Run locally

Requirements: Node.js 20+ and npm.

```sh
npm install
npm run dev
```

## Deploy

### GitHub Pages

The GitHub Actions workflow deploys the project page from `main`. In the repository, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**. Its workflow sets `GITHUB_PAGES=true`, so assets, the manifest, and the service worker use `/check-the-imposter/`. To create that build locally, run `GITHUB_PAGES=true npm run build` (PowerShell: `$env:GITHUB_PAGES='true'; npm run build`).

### Cloudflare Workers

This repository includes `wrangler.jsonc` for a Worker with static assets. In Cloudflare, open **Workers & Pages → Create application → Workers → Connect to Git** (the dashboard may label this **Create Worker** or **Connect Git repository**). Select `abin-ms/check-the-imposter`, production branch `main`, and repository root `/`. In the build settings use:

```text
Build command: npm ci && npm test && npm run build
Deploy command: npx wrangler deploy
Root directory: /
Static assets directory: ./dist (set in wrangler.jsonc)
```

The Wrangler config points at `./dist`; leave `GITHUB_PAGES` unset so Vite builds for `/`. `public/_headers` is copied into `dist/_headers` and supplies the response security and cache headers. Save and deploy. Cloudflare Workers Builds creates and manages its deployment token; no API token or secret needs to be committed or added to GitHub. If you instead deploy from GitHub Actions, create a Cloudflare API token with Workers Scripts edit permission and account ID, then store them as repository Actions secrets (for example `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`) and use Wrangler's GitHub Action.

For `findthatunfollower.com`, add the domain to your Cloudflare account first. If Cloudflare asks you to change nameservers, follow the instructions at the domain registrar and wait for Cloudflare to activate the zone. After the first Worker deployment, open **Workers & Pages → followcheck → Settings → Domains & Routes → Add → Custom domain**, enter `findthatunfollower.com`, and confirm. Cloudflare creates the DNS record and provisions TLS. If GitHub Pages currently uses this domain, remove the custom-domain setting in GitHub Pages and remove any DNS records that point to GitHub Pages before attaching the Worker. Dashboard labels can vary slightly by account rollout; the current Workers Builds configuration labels are **Build command**, **Deploy command**, and **Root directory**.

### Docker

Build and run the nginx image locally:

```sh
docker build -t followcheck .
docker run --rm -p 8081:80 followcheck
```

Open [http://localhost:8081](http://localhost:8081).

Or use Docker Compose:

```sh
docker compose up --build
```

Open [http://localhost:8081](http://localhost:8081). Stop the service with:

```sh
docker compose down
```

## Testing

Run the automated tests and production build with:

```sh
npm test
npm run build
```

## Licence and disclaimer

This project is free, open source, and ad-free, and is licensed under the MIT Licence; see [LICENSE](LICENSE). This project is an independent, unofficial tool and is not affiliated with, endorsed by, or sponsored by Instagram or Meta.

## Sample data.

Synthetic examples are available in `samples/fake-demo/` and `samples/fake-instagram-export.zip`. The ZIP demo is expected to show `demo_bob` as not following back, `demo_diana` as a fan, and `demo_alice` and `demo_charlie` as mutuals. Do not use the other sample files as proof that real accounts are represented.
