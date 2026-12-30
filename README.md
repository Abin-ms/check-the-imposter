# Find That Unfollower

[Open Find That Unfollower](https://abin-ms.github.io/check-the-imposter/)

Find That Unfollower is a free, open-source, ad-free web app for comparing the followers and following lists in your Instagram data export. It helps you see which accounts do not follow you back, which accounts follow you but you do not follow, and which accounts are mutuals.

The app processes the export in your browser. It does not ask for your Instagram password, connect to Instagram APIs, scrape Instagram, or send the export to a backend. It has no analytics or tracking.

## What it does

- Shows **Not following back**, **Fans**, and **Mutuals** lists.
- Lets you search, sort, and page through results.
- Lets you mark accounts to keep. The keep-list is stored in localStorage on your device.
- Exports result lists as CSV.
- Exports the current search matches from **Not following back** as a plain-text queue. Kept accounts are left out.
- Hides Instagram export placeholders whose usernames start with `__deleted__` from **Not following back** results.
- Offers an optional Tampermonkey userscript that opens the next profile after you click Instagram's **Unfollow** button yourself.

The queue helper does not unfollow accounts. It never clicks or simulates clicks, logs in, handles credentials, or calls Instagram APIs.

## Get your Instagram data

1. In Instagram, open **Accounts Center**.
2. Choose **Your information and permissions** → **Download your information**.
3. Request the information for the Instagram profile you want to check.
4. Choose **Some of your information** and select **Followers and following**.
5. Select **Download to device**, choose **All time**, and choose **JSON** format.
6. Download the ZIP when Instagram makes it available. Keep the ZIP intact; Find That Unfollower can read supported ZIP exports directly.

Instagram's menus can change. If you extract the ZIP yourself, select `following.json` and every available `followers_1.json`, `followers_2.json`, and other `followers_*.json` file together.

## Use the website

1. Open [Find That Unfollower](https://abin-ms.github.io/check-the-imposter/).
2. Drop your Instagram ZIP onto the upload area, or choose the ZIP file. You can also select `following.json` and all follower JSON files.
3. Wait for the browser to process the files. Your results appear on the same device.
4. Choose one of the three tabs:
   - **Not following back:** accounts in your following list that are not in your followers list.
   - **Fans:** accounts in your followers list that are not in your following list.
   - **Mutuals:** accounts present in both lists.
5. Use the search field to find usernames. Use the sort menu to change the order. The list is paginated when it is large.
6. On **Not following back**, click **Keep** beside any account you want to exclude from the queue. Click **Kept** to unmark it. **Clear keep-list** removes all keep marks.
7. Choose **Export CSV** to download the active result list as a spreadsheet-friendly file.
8. For the manual queue helper, choose **Export for queue**. It downloads `not-following-back.txt`, with one username per line, using the current search filter and excluding kept accounts.

The **Compared following** total reflects the source export and can include deleted-account placeholders. Those placeholders are hidden from the **Not following back** list.

## Install Tampermonkey and add the userscript

The next-profile helper is for desktop browsers that support Tampermonkey. It does not run inside the Instagram mobile app, and Chrome on phones does not support browser extensions. On a phone, you can still use the website and export the queue, then open profiles manually from the list.

### Install Tampermonkey

1. Open the browser you use for Instagram on your computer.
2. Install [Tampermonkey from the Chrome Web Store](https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo) in Chrome or Brave. For another desktop browser, use its official extension store and confirm that Tampermonkey is available there.
3. Confirm the browser's **Add extension** prompt.
4. Open the Tampermonkey icon beside the address bar. If it is not visible, open the browser's Extensions menu and select Tampermonkey.

### Add the Find That Unfollower script

1. Open the [`scripts/followcheck-queue.user.js` file on GitHub](https://github.com/abin-ms/check-the-imposter/blob/main/scripts/followcheck-queue.user.js).
2. Select **Raw** to view the script as plain text.
3. Copy the entire script: press **Ctrl+A**, then **Ctrl+C** on Windows/Linux, or **Cmd+A**, then **Cmd+C** on Mac.
4. Open the Tampermonkey Dashboard and choose **Create a new script**.
5. In the editor, select and delete the starter text. Paste the script you copied from GitHub.
6. Save with **Ctrl+S** on Windows/Linux or **Cmd+S** on Mac. Check that **Find That Unfollower Queue Helper** is enabled in the dashboard.
7. Open or refresh Instagram in that same browser. The helper panel should appear at the bottom-right of the page.

If the GitHub script has changed since you installed it, repeat these steps to replace the editor contents with the latest version.

## Load and use the queue helper

1. In Find That Unfollower, export `not-following-back.txt` as described above.
2. Open Instagram in the browser where Tampermonkey and the script are installed. Sign in yourself if needed; the script does not handle login.
3. In the bottom-right Find That Unfollower panel, click **Choose list** and select `not-following-back.txt`.
4. Check the status line. It shows the current position, total number of usernames, and current username, for example `1/25 username`.
5. Click **Open**. The helper opens the profile at the current queue position. Review the profile yourself.
6. If you choose to unfollow that account, click Instagram's **Unfollow** button yourself. The helper waits a fixed two seconds, checks the page for “try again later” or “action blocked” text, and opens the next profile if it does not find a warning.
7. Click **Skip / keep** to advance to the next queue entry without unfollowing the current account. This does not add the account to the website's keep-list; it only skips it in the loaded queue.
8. The loaded queue and current position are stored by Tampermonkey on your device and survive page reloads. Loading a different queue file starts that queue at its first username.

The helper checks for warning text; it cannot verify that Instagram completed an unfollow. Instagram layouts and wording can change, and this userscript assumes an English interface. If Instagram shows an “action blocked” or “try again later” warning, stop and wait before continuing. Unfollowing many accounts quickly, even by hand, can trigger Instagram limits. Use small batches and proceed at your own risk.

## Privacy and disclaimer

Instagram export files are processed locally by the website. The userscript stores the queue and its position locally through Tampermonkey. Opening a profile or using Instagram contacts Instagram because you chose to do so. Find That Unfollower is not affiliated with, endorsed by, or sponsored by Instagram or Meta.

## For contributors

### Set up and check a change

Requirements: Node.js 20+ and npm.

```sh
npm ci
npm run dev
```

Before opening a pull request, run:

```sh
npm test
npm run build
```

### Project map

- `src/App.jsx` contains the main interface, import flow, result lists, keep-list, and export controls.
- `src/lib/instagram.js` imports supported Instagram JSON/ZIP files, compares account lists, and builds CSV and queue exports.
- `src/styles.css` contains the app styles and responsive layouts.
- `scripts/followcheck-queue.user.js` is the optional Tampermonkey queue helper.
- `tests/` contains Node test files. `samples/fake-demo/` and `samples/fake-instagram-export.zip` contain synthetic data for development.
- `nginx.conf` and `public/_headers` define deployment security headers.

### Contribution guidelines

- Keep Instagram export parsing and comparison in the browser. Do not add a backend, Instagram login, credential handling, scraping, Instagram API calls, analytics, or tracking.
- Never commit real Instagram exports or usernames. Use only synthetic fixtures in tests and `samples/`.
- Keep the userscript manual: it may open the next profile after a user's own click, but must never click Instagram controls, simulate events, or add randomized delays or detection-evasion behavior.
- Add or update focused tests for changes to parsing, comparison, or export behavior.
- Preserve the security headers in `nginx.conf` and `public/_headers` when changing deployment files.

The project is licensed under the MIT Licence; see [LICENSE](LICENSE). Synthetic examples are available in `samples/fake-demo/` and `samples/fake-instagram-export.zip`.
