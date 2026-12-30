// Untested against future Instagram layouts; assumes an English interface.
// Find That Unfollower queue helper only navigates after you click Instagram's Unfollow button.
// It never clicks, simulates events, logs in, or calls Instagram APIs.
// ==UserScript==
// @name         Find That Unfollower Queue Helper
// @namespace    https://github.com/abin-ms/check-the-imposter
// @version      1.1.0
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
  panel.id = "followcheck-queue-panel";
  Object.assign(panel.style, {
    position: "fixed", right: "16px", bottom: "16px", zIndex: "2147483647",
    boxSizing: "border-box", width: "min(310px, calc(100vw - 32px))", padding: "15px",
    color: "#f4f7f5", background: "rgba(19, 25, 23, 0.97)",
    border: "1px solid #53665c", borderRadius: "14px", font: "13px/1.4 system-ui, sans-serif",
    boxShadow: "0 12px 36px rgba(0,0,0,.42)", backdropFilter: "blur(12px)"
  });
  const heading = document.createElement("div");
  heading.textContent = "Find That Unfollower queue";
  Object.assign(heading.style, { fontSize: "14px", fontWeight: "700", letterSpacing: ".01em", marginBottom: "10px" });
  const fileRow = document.createElement("div");
  Object.assign(fileRow.style, { display: "flex", alignItems: "center", gap: "9px", minWidth: "0" });
  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = ".txt,text/plain";
  fileInput.setAttribute("aria-label", "Choose queue text file");
  fileInput.style.position = "absolute";
  fileInput.style.width = "1px";
  fileInput.style.height = "1px";
  fileInput.style.opacity = "0";
  fileInput.style.pointerEvents = "none";
  const fileLabel = document.createElement("label");
  fileLabel.textContent = "Choose list";
  fileLabel.htmlFor = "followcheck-queue-file";
  fileInput.id = fileLabel.htmlFor;
  Object.assign(fileLabel.style, {
    flex: "0 0 auto", padding: "8px 11px", color: "#eff8f1", background: "#34443a",
    border: "1px solid #586e5e", borderRadius: "8px", fontWeight: "600", cursor: "pointer"
  });
  const fileName = document.createElement("span");
  fileName.textContent = "No file selected";
  Object.assign(fileName.style, { color: "#aebbb2", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });
  fileRow.append(fileLabel, fileInput, fileName);
  const openButton = document.createElement("button");
  openButton.textContent = "Open";
  const skipButton = document.createElement("button");
  skipButton.textContent = "Skip / keep";
  for (const button of [openButton, skipButton]) {
    Object.assign(button.style, {
      flex: "1", minHeight: "36px", padding: "7px 10px", color: "#f4f7f5",
      background: "#29332d", border: "1px solid #46554b", borderRadius: "8px",
      font: "600 13px system-ui, sans-serif", cursor: "pointer"
    });
  }
  Object.assign(openButton.style, { color: "#102016", background: "#a7d7b1", borderColor: "#a7d7b1" });
  const status = document.createElement("div");
  status.setAttribute("role", "status");
  Object.assign(status.style, {
    marginTop: "10px", paddingTop: "9px", borderTop: "1px solid #39463e",
    color: "#e4ebe6", fontSize: "12px", overflowWrap: "anywhere"
  });
  const controls = document.createElement("div");
  Object.assign(controls.style, { display: "flex", gap: "8px", marginTop: "10px" });
  controls.append(openButton, skipButton);
  panel.append(heading, fileRow, controls, status);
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
    fileName.textContent = file.name;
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
