// Untested against future Instagram layouts; assumes an English interface.
// FollowCheck queue helper only navigates after you click Instagram's Unfollow button.
// It never clicks, simulates events, logs in, or calls Instagram APIs.
// ==UserScript==
// @name         FollowCheck Queue Helper
// @namespace    https://github.com/abin-ms/check-the-imposter
// @version      1.0.1
// @description  Open queued profiles after your own Unfollow clicks.
// @match        https://www.instagram.com/*
// @grant        GM_getValue
// @grant        GM_setValue
// ==/UserScript==

(function () {
  "use strict";

  const LIST_KEY = "followcheckQueueList";
  const INDEX_KEY = "followcheckQueueIndex";
  const DELAY_MS = 2000;
  let advancing = false;

  const panel = document.createElement("div");
  Object.assign(panel.style, {
    position: "fixed", right: "16px", bottom: "16px", zIndex: "2147483647",
    width: "260px", padding: "12px", color: "#fff", background: "#202124",
    border: "1px solid #777", borderRadius: "8px", font: "14px sans-serif",
    boxShadow: "0 2px 12px #0008"
  });
  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = ".txt,text/plain";
  fileInput.setAttribute("aria-label", "Choose queue text file");
  fileInput.style.width = "100%";
  const openButton = document.createElement("button");
  openButton.textContent = "Open";
  const skipButton = document.createElement("button");
  skipButton.textContent = "Skip / keep";
  const status = document.createElement("div");
  status.setAttribute("role", "status");
  status.style.marginTop = "8px";
  status.style.overflowWrap = "anywhere";
  const controls = document.createElement("div");
  Object.assign(controls.style, { display: "flex", gap: "8px", marginTop: "8px" });
  controls.append(openButton, skipButton);
  panel.append(fileInput, controls, status);
  document.documentElement.append(panel);

  function getList() {
    const value = GM_getValue(LIST_KEY, []);
    return Array.isArray(value) ? value : [];
  }
  function getIndex() {
    const value = Number(GM_getValue(INDEX_KEY, 0));
    return Number.isInteger(value) && value >= 0 ? value : 0;
  }
  function currentUser() {
    return getList()[getIndex()] || "";
  }
  function showStatus(message) {
    const list = getList();
    const index = getIndex();
    status.textContent = message || (list.length && index < list.length
      ? `${index + 1}/${list.length} ${list[index]}`
      : `${Math.min(index, list.length)}/${list.length} complete`);
  }
  function profilePath(username) {
    return `/${encodeURIComponent(username)}/`;
  }
  function openCurrent() {
    const username = currentUser();
    if (!username) return showStatus("Queue complete or empty.");
    if (location.pathname.replace(/\/+$/, "/").toLowerCase() === profilePath(username).toLowerCase()) {
      showStatus();
      return;
    }
    location.assign(`https://www.instagram.com${profilePath(username)}`);
  }

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    const names = (await file.text()).split(/\r?\n/).map((line) => line.trim().replace(/^@/, ""))
      .filter((name) => /^[A-Za-z0-9._]{1,30}$/.test(name));
    GM_setValue(LIST_KEY, names);
    GM_setValue(INDEX_KEY, 0);
    showStatus();
  });
  openButton.addEventListener("click", openCurrent);
  skipButton.addEventListener("click", () => {
    const list = getList();
    if (getIndex() >= list.length) return showStatus("Queue complete or empty.");
    GM_setValue(INDEX_KEY, getIndex() + 1);
    showStatus();
  });

  document.addEventListener("click", (event) => {
    if (advancing || !(event.target instanceof Element)) return;
    const button = event.target.closest("button, [role=\"button\"]");
    if (!button || button.textContent.trim() !== "Unfollow") return;
    const username = currentUser();
    if (!username || location.pathname.replace(/\/+$/, "/").toLowerCase() !== profilePath(username).toLowerCase()) return;
    advancing = true;
    showStatus("Unfollow click detected; checking in 2 seconds…");
    window.setTimeout(() => {
      if (/try again later|action blocked/i.test(document.body?.innerText || "")) {
        showStatus("Instagram warning - stopped. Wait before continuing.");
        advancing = false;
        return;
      }
      const nextIndex = getIndex() + 1;
      GM_setValue(INDEX_KEY, nextIndex);
      const list = getList();
      if (nextIndex < list.length) location.assign(`https://www.instagram.com${profilePath(list[nextIndex])}`);
      else showStatus();
      advancing = false;
    }, DELAY_MS);
  }, true);

  showStatus();
})();
