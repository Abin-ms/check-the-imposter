# Check the Imposter

Check the Imposter compares the followers and following lists from your Instagram information export. It identifies accounts that do not follow you back, accounts that follow you but you do not follow, and mutual followers.

## Features

- Import a supported Instagram JSON export or a ZIP export directly.
- Import split `followers_*.json` files together with `following.json`.
- View not following back, fans, and mutual followers.
- Search and sort account lists, paginate results, and export CSV files.
- Installable PWA with offline app shell, responsive themes, and file size and format validation.

## Privacy

Instagram export files are processed locally in your browser by the application. No Instagram login is required, and the project has no processing backend, Instagram API integration, scraping, analytics, or tracking. The application does not intentionally upload selected files to a server. Profile links contact Instagram only when you choose to open one.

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

## Run with Docker

```sh
docker build -t followcheck .
docker run --rm -p 8081:80 followcheck
```

Open [http://localhost:8081](http://localhost:8081).

## Docker Compose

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

## Deployment

GitHub Pages deployment is configured in `.github/workflows/deploy.yml`. It builds the app with the project-page base path and deploys the artifact when changes reach `main`. Enable GitHub Pages with GitHub Actions in the repository settings.

Cloudflare Pages is also supported as a static host. Use `npm ci && npm test && npm run build` as the build command and `dist` as the output directory; leave `GITHUB_PAGES` unset for the root path. Cloudflare Pages reads the security headers from `public/_headers`.

## Licence and disclaimer

This project is free, open source, and ad-free, and is licensed under the MIT Licence; see [LICENSE](LICENSE). This project is an independent, unofficial tool and is not affiliated with, endorsed by, or sponsored by Instagram or Meta.

## Sample data.

Synthetic examples are available in `samples/fake-demo/` and `samples/fake-instagram-export.zip`. The ZIP demo is expected to show `demo_bob` as not following back, `demo_diana` as a fan, and `demo_alice` and `demo_charlie` as mutuals. Do not use the other sample files as proof that real accounts are represented.
