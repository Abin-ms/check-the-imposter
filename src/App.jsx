import React, { useMemo, useRef, useState } from "react";
import { compareAccounts, downloadCsv, downloadQueueList, importInstagramFiles } from "./lib/instagram.js";

const TABS = [
  { id: "notFollowingBack", label: "Not following back", description: "You follow them, but they don't follow you." },
  { id: "fans", label: "Fans", description: "They follow you, but you don't follow them." },
  { id: "mutuals", label: "Mutuals", description: "You follow each other." }
];
const PAGE_SIZE = 50;

const UPLOAD_ICON = "↟";

export default function App() {
  const [opening, setOpening] = useState(false);
  const showApp = new URLSearchParams(window.location.search).get("app") === "1";
  if (showApp) return <MainApp />;

  function openApp(event) {
    event.preventDefault();
    if (opening) return;
    setOpening(true);
    const delay = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 560;
    window.setTimeout(() => {
      window.location.href = `${import.meta.env.BASE_URL}?app=1`;
    }, delay);
  }

  return <LandingPage opening={opening} onOpen={openApp} />;
}

function LandingPage({ opening, onOpen }) {
  return (
    <main className={`landing-page${opening ? " is-opening" : ""}`}>
      <h1 className="sr-only">Find That Unfollower</h1>
      <img
        className="landing-cover"
        src={`${import.meta.env.BASE_URL}find-that-unfollower-cover.jpg`}
        alt="Find That Unfollower cover showing a private follower comparison on a laptop, with a queue export and next-profile helper illustration."
      />
      <a className="landing-continue" href={`${import.meta.env.BASE_URL}?app=1`} onClick={onOpen} aria-label="Open the app" title="Open the app">
        <span className="landing-arrow" aria-hidden="true">→</span>
      </a>
      <p className="landing-privacy">Your Instagram export is processed on your device.</p>
    </main>
  );
}

function MainApp() {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState(null);
  const [activeTab, setActiveTab] = useState("notFollowingBack");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("alpha");
  const [page, setPage] = useState(1);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [keepList, setKeepList] = useState(() => {
    try { return JSON.parse(localStorage.getItem("followcheck-keep-list") || "[]"); } catch { return []; }
  });

  function updateKeepList(next) {
    setKeepList(next);
    localStorage.setItem("followcheck-keep-list", JSON.stringify(next));
  }

  async function processFiles(files) {
    setError("");
    if (!files?.length) return;
    setSelectedFiles([...files].map((f) => ({ name: f.name, size: f.size })));
    setLoading(true);
    try {
      const source = await importInstagramFiles(files);
      const compared = compareAccounts(source);
      setResults({ ...compared, totalFollowers: source.followers.length, totalFollowing: source.following.length });
      setActiveTab("notFollowingBack");
      setSearch("");
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong while reading the export.");
      setResults(null);
    } finally {
      setLoading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const current = results?.[activeTab] ?? [];
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    const list = current.filter((item) => item.username.toLowerCase().includes(query));
    return [...list].sort((a, b) => {
      if (sort === "date-asc" || sort === "date-desc") {
        if (a.timestamp && b.timestamp && a.timestamp !== b.timestamp) {
          return sort === "date-asc" ? a.timestamp - b.timestamp : b.timestamp - a.timestamp;
        }
        if (a.timestamp && !b.timestamp) return -1;
        if (!a.timestamp && b.timestamp) return 1;
      }
      return a.username.localeCompare(b.username, undefined, { sensitivity: "base" });
    });
  }, [current, search, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function chooseTab(id) {
    setActiveTab(id);
    setPage(1);
    setSearch("");
  }

  function reset() {
    setResults(null);
    setError("");
    setSearch("");
    setPage(1);
    setSelectedFiles([]);
  }

  return (
    <main className="app">
      <header className="topbar">
        <a className="brand" href={import.meta.env.BASE_URL} aria-label="Find That Unfollower home">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="10.8" cy="10.8" r="6.3" />
              <path d="m15.4 15.4 4.1 4.1" />
            </svg>
          </span>
          <span>Find that <b>Unfollower</b></span>
        </a>
      </header>

      <div className="main">
        <section className="section upload-section">
          <div className="upload-card">
            <div className="dropzone"
              onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => { event.preventDefault(); setDragging(false); processFiles(event.dataTransfer.files); }}
            >
              <div className="upload-icon">{UPLOAD_ICON}</div>
              <h2>{loading ? "Reading your export…" : "Drop your Instagram export here"}</h2>
              <p>Upload your ZIP file, or select the followers and following JSON files.</p>

              {selectedFiles.length > 0 && (
                <div className="file-list">
                  {selectedFiles.map((file, index) => (
                    <div className="file-list-item" key={index}>
                      <span className="file-name">{file.name}</span>
                      <span className="file-size">{(file.size / 1024 / 1024).toFixed(2)} MB</span>
                    </div>
                  ))}
                </div>
              )}

              <button className="primary-button" disabled={loading} onClick={() => inputRef.current?.click()}>
                {loading ? (<> <span className="loading-spinner" aria-hidden="true"></span> Processing… </>) : "Choose files"}
              </button>
              <input
                ref={inputRef}
                type="file"
                accept=".zip,.json,application/json,application/zip"
                multiple
                hidden
                onChange={(event) => processFiles(event.target.files)}
              />
              <small>ZIP or JSON · 100 MB per file · processed on this device</small>
            </div>

            <div className="privacy-note">
          
              <strong>Private by design.</strong> Files are processed locally in your browser. Nothing is uploaded, and no Instagram login is required.
            </div>

            {error && (
              <div className="error-box" role="alert">
                <strong>Couldn't read those files</strong>
                <span>{error}</span>
              </div>
            )}

            <div className="howto">
              <h3>How to download your Instagram data</h3>
              <ol>
                <li>Open Instagram and go to <b>Accounts Center</b>.</li>
                <li>Choose <b>Your information and permissions</b> → <b>Download your information</b>.</li>
                <li>Select <b>Some of your information</b> → <b>Followers and following</b>.</li>
                <li>Choose <b>Download to device</b>, set date range to <b>All time</b>, and format to <b>JSON</b>.</li>
                <li>Download the ZIP and upload it here. No need to extract it.</li>
              </ol>
              <p className="hint">Tip: HTML exports won't work. Select JSON when requesting your download.</p>
            </div>
          </div>
        </section>

        {results && (
          <section className="section results-section">
            <div className="results-header">
              <div>
                <div className="eyebrow"><span className="live-dot" /> Your results</div>
                <h2>Your follow report</h2>
              </div>
              <button className="secondary-button new-analysis-button" onClick={reset}><span>←</span> New analysis</button>
            </div>

            <div className="summary-grid">
              <div className="summary-card">
                <span>Not following back</span>
                <strong>{results.notFollowingBack.length.toLocaleString()}</strong>
                <small>Following − followers</small>
              </div>
              <div className="summary-card">
                <span>Fans</span>
                <strong>{results.fans.length.toLocaleString()}</strong>
                <small>Followers − following</small>
              </div>
              <div className="summary-card">
                <span>Mutuals</span>
                <strong>{results.mutuals.length.toLocaleString()}</strong>
                <small>Following ∩ followers</small>
              </div>
            </div>

            <div className="dataset-note">
              Compared {results.totalFollowing.toLocaleString()} following against {results.totalFollowers.toLocaleString()} followers. Duplicate usernames were removed. Deleted-account placeholders are hidden from Not following back results.
            </div>

            <div className="tabs" role="tablist" aria-label="Account lists">
              {TABS.map((tab) => (
                <button key={tab.id} role="tab" aria-selected={activeTab === tab.id} className={activeTab === tab.id ? "tab active" : "tab"} onClick={() => chooseTab(tab.id)}>
                  {tab.label}<span>{results[tab.id].length.toLocaleString()}</span>
                </button>
              ))}
            </div>

            <div className="list-card">
              <div className="list-toolbar">
                <div className="list-toolbar-group">
                  <h3>{TABS.find((tab) => tab.id === activeTab).label}</h3>
                  <p>{TABS.find((tab) => tab.id === activeTab).description}</p>
                </div>
                <div className="list-actions">
                  {activeTab === "notFollowingBack" && <>
                    <button className="secondary-button" onClick={() => downloadQueueList(filtered, "", keepList)}>Export for queue</button>
                    <button className="secondary-button" disabled={!keepList.length} onClick={() => updateKeepList([])}>Clear keep-list</button>
                  </>}
                  <button className="secondary-button csv-button" onClick={() => downloadCsv(current, `${activeTab}.csv`)}>
                    <span>↓</span> Export CSV
                  </button>
                </div>
              </div>
              {activeTab === "notFollowingBack" && (
                <details className="queue-mobile-help">
                  <summary>Using a phone?</summary>
                  <p>The queue export works on your phone. The Find That Unfollower panel that opens the next profile needs a compatible browser extension(Tampermonkey) and userscript; it is not available in the Chrome app on phones. You can still open profiles from the exported list and choose what to do yourself. The helper never clicks Unfollow for you.</p>
                </details>
              )}

              <div className="filters">
                <label className="search-box">
                  <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search usernames…" />
                </label>
                <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }} aria-label="Sort accounts" className="sort-select">
                  <option value="alpha">A–Z</option>
                  <option value="date-desc">Followed date: newest</option>
                  <option value="date-asc">Followed date: oldest</option>
                </select>
              </div>

              <div className="account-list">
                {visible.length ? (
                  <div>
                    {visible.map((item) => (
                      <div className="account-row" key={item.username.toLowerCase()}>
                        <div className="avatar">{item.username.charAt(0).toUpperCase()}</div>
                        <div className="account-info">
                          <a href={`https://www.instagram.com/${encodeURIComponent(item.username)}/`} target="_blank" rel="noopener noreferrer">{item.username}</a>
                          <small>{item.timestamp ? `Followed ${new Date(item.timestamp * 1000).toLocaleDateString()}` : "Instagram profile"}</small>
                        </div>
                        {activeTab === "notFollowingBack" && <button className="secondary-button" aria-pressed={keepList.some((name) => name.toLowerCase() === item.username.toLowerCase())}
                          onClick={() => {
                            const isKept = keepList.some((name) => name.toLowerCase() === item.username.toLowerCase());
                            updateKeepList(isKept ? keepList.filter((name) => name.toLowerCase() !== item.username.toLowerCase()) : [...keepList, item.username]);
                          }}>{keepList.some((name) => name.toLowerCase() === item.username.toLowerCase()) ? "Kept" : "Keep"}</button>}
                        <a className="profile-link" href={`https://www.instagram.com/${encodeURIComponent(item.username)}/`} target="_blank" rel="noopener noreferrer" aria-label={`Open ${item.username} on Instagram`}>→</a>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state">
                    <span>—</span>
                    <b>{filtered.length === 0 && search ? "No matches found" : "Nothing to show here"}</b>
                    <p>{search ? "Try another username." : "This list is empty for your export."}</p>
                  </div>
                )}
              </div>

              <div className="pagination">
                <span className="page-info">{filtered.length ? `${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, filtered.length)} of ${filtered.length}` : "0 accounts"}</span>
                <div className="page-controls">
                  <button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
                  <span>Page {page} / {totalPages}</span>
                  <button disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next</button>
                </div>
              </div>
            </div>
          </section>
        )}

        <footer>
          <p>Find That Unfollower is an independent project and is not affiliated with Instagram or Meta.</p>
          <p>Made for privacy. <a href="https://github.com/" target="_blank" rel="noopener noreferrer">Open-source project</a> · MIT Licence</p>
        </footer>
      </div>
    </main>
  );
}
