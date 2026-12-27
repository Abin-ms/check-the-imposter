import React, { useMemo, useRef, useState } from "react";
import { downloadCsv } from "./lib/instagram.js";

const TABS = [
  { id: "notFollowingBack", label: "Not following back", description: "You follow them, but they don't follow you." },
  { id: "fans", label: "Fans", description: "They follow you, but you don't follow them." },
  { id: "mutuals", label: "Mutuals", description: "You follow each other." }
];
const PAGE_SIZE = 50;

export default function App() {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [liveMessage, setLiveMessage] = useState("");
  const [error, setError] = useState("");
  const [results, setResults] = useState(null);
  const [activeTab, setActiveTab] = useState("notFollowingBack");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("alpha");
  const [page, setPage] = useState(1);
  const [dark, setDark] = useState(true);
  const [updateAvailable, setUpdateAvailable] = useState(false);

  React.useEffect(() => {
    const announce = () => setUpdateAvailable(true);
    window.addEventListener("app-update-available", announce);
    return () => window.removeEventListener("app-update-available", announce);
  }, []);

  async function processFiles(files) {
    setError("");
    if (!files?.length) return;
    setLoading(true);
    setProgress(0);
    setLiveMessage("Reading your export on this device.");
    const worker = new Worker(new URL("./import.worker.js", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }) => {
      if (data.type === "progress") {
        const percent = Math.round(data.progress * 100);
        setProgress(percent);
        setLiveMessage(`Reading your export: ${percent} percent complete.`);
      }
      if (data.type === "success") {
        setResults(data.result);
        setLiveMessage(`${data.result.notFollowingBack.length.toLocaleString()} accounts don't follow you back. Results are ready.`);
        setActiveTab("notFollowingBack");
        setSearch("");
        setPage(1);
        setLoading(false);
        worker.terminate();
      }
      if (data.type === "error") {
        setError(data.message);
        setLiveMessage("Could not read those files. Check the error message.");
        setResults(null);
        setLoading(false);
        worker.terminate();
      }
      if (inputRef.current) inputRef.current.value = "";
    };
    worker.onerror = () => {
      setError("Something went wrong while reading the export. Please try again.");
      setResults(null);
      setLoading(false);
      worker.terminate();
      if (inputRef.current) inputRef.current.value = "";
    };
    worker.postMessage({ type: "import", files: [...files] });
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
  }

  return (
    <main className={dark ? "app dark" : "app light"}>
      <div className="sr-only" aria-live="polite" aria-atomic="true">{liveMessage}</div>
      {updateAvailable && <div className="update-prompt" role="status">New version available. <button onClick={() => window.dispatchEvent(new Event("activate-app-update"))}>Reload</button></div>}
      <header className="topbar">
        <a className="brand" href="#" aria-label="Check the Imposter home">
          <span className="brand-mark">✓</span><span>Find that <b>Unfollower</b></span>
        </a>
        <button className="theme-toggle" onClick={() => setDark(!dark)} aria-label="Toggle colour theme">
          {dark ? "☀ Light mode" : "☾ Dark mode"}
        </button>
      </header>

      <section className="hero">
        <div className="eyebrow"><span className="live-dot" /> PRIVATE INSTAGRAM CHECKER</div>
        <h1>Who's not following<br /><span>you back?</span></h1>
        <p className="hero-copy">Find the accounts you follow that don't follow you back.<br className="desktop-only" /> No login. No tracking. No awkward guessing.</p>
        <div className="privacy-pill"><span>⌑</span> Your files never leave your device.</div>
      </section>

      {!results && (
        <section className="upload-card">
          <div
            className={`dropzone ${dragging ? "dragging" : ""}`}
            onDragEnter={(event) => { event.preventDefault(); if (!dragging) setLiveMessage("Files are over the drop area. Release to analyze them."); setDragging(true); }}
            onDragOver={(event) => event.preventDefault()}
            onDragLeave={() => { setDragging(false); setLiveMessage("File drag left the drop area."); }}
            onDrop={(event) => { event.preventDefault(); setDragging(false); setLiveMessage("Files dropped. Starting analysis."); processFiles(event.dataTransfer.files); }}
          >
            <div className="upload-icon">↑</div>
            <h2>{loading ? `Reading your export… ${progress}%` : "Drop your Instagram export here"}</h2>
            <p>Upload your ZIP file, or select the followers and following JSON files.</p>
            <button className="primary-button" disabled={loading} onClick={() => inputRef.current?.click()}>
              {loading ? "Please wait…" : "Choose files"}
            </button>
            <input
              ref={inputRef}
              type="file"
              accept=".zip,.json,application/json,application/zip"
              multiple
              hidden
              onChange={(event) => processFiles(event.target.files)}
            />
            <small>ZIP up to 50 MB, or JSON up to 100 MB per file · processed on this device</small>
          </div>
          {error && <div className="error-box" role="alert"><b>Couldn't read those files</b><span>{error}</span></div>}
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
        </section>
      )}

      {results && (
        <section className="results-section">
          <div className="results-heading">
            <div><div className="eyebrow">YOUR RESULTS</div><h2>Your follow report</h2></div>
            <button className="secondary-button" onClick={reset}>← New analysis</button>
          </div>
          <div className="summary-grid">
            <div className="summary-card highlight"><span>Not following back</span><strong>{results.notFollowingBack.length.toLocaleString()}</strong><small>Following − followers</small></div>
            <div className="summary-card"><span>Fans</span><strong>{results.fans.length.toLocaleString()}</strong><small>Followers − following</small></div>
            <div className="summary-card"><span>Mutuals</span><strong>{results.mutuals.length.toLocaleString()}</strong><small>Following ∩ followers</small></div>
          </div>
          <div className="dataset-note">Compared {results.totalFollowing.toLocaleString()} following against {results.totalFollowers.toLocaleString()} followers. Duplicate usernames were removed.</div>

          <div className="tabs" role="tablist" aria-label="Account lists">
            {TABS.map((tab) => (
              <button key={tab.id} role="tab" aria-selected={activeTab === tab.id} className={activeTab === tab.id ? "tab active" : "tab"} onClick={() => chooseTab(tab.id)}>
                {tab.label}<span>{results[tab.id].length.toLocaleString()}</span>
              </button>
            ))}
          </div>
          <div className="list-card">
            <div className="list-toolbar">
              <div><h3>{TABS.find((tab) => tab.id === activeTab).label}</h3><p>{TABS.find((tab) => tab.id === activeTab).description}</p></div>
              <button className="secondary-button csv-button" onClick={() => downloadCsv(current, `${activeTab}.csv`)}>↓ Export CSV</button>
            </div>
            <div className="filters">
              <label className="search-box"><span>⌕</span><input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search usernames…" /></label>
              <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }} aria-label="Sort accounts">
                <option value="alpha">A–Z</option>
                <option value="date-desc">Followed date: newest</option>
                <option value="date-asc">Followed date: oldest</option>
              </select>
            </div>
            {visible.length ? (
              <div className="account-list">
                {visible.map((item) => (
                  <div className="account-row" key={item.username.toLowerCase()}>
                    <div className="avatar">{item.username.charAt(0).toUpperCase()}</div>
                    <div className="account-info"><a href={`https://www.instagram.com/${encodeURIComponent(item.username)}/`} target="_blank" rel="noopener noreferrer">{item.username}</a><small>{item.timestamp ? `Followed ${new Date(item.timestamp * 1000).toLocaleDateString()}` : "Instagram profile"}</small></div>
                    <a className="profile-link" href={`https://www.instagram.com/${encodeURIComponent(item.username)}/`} target="_blank" rel="noopener noreferrer" aria-label={`Open ${item.username} on Instagram`}>↗</a>
                  </div>
                ))}
              </div>
            ) : <div className="empty-state"><span>◎</span><b>{filtered.length === 0 && search ? "No matches found" : "Nothing to show here"}</b><p>{search ? "Try another username." : "This list is empty for your export."}</p></div>}
            <div className="pagination">
              <span>{filtered.length ? `${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, filtered.length)} of ${filtered.length}` : "0 accounts"}</span>
              <div><button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page} / {totalPages}</span><button disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next</button></div>
            </div>
          </div>
        </section>
      )}
      <footer>
        <p>Check the Imposter is an independent project and is not affiliated with Instagram or Meta.</p>
        <p>Made for privacy. <a href="https://github.com/" target="_blank" rel="noopener noreferrer">Open-source project</a> · MIT Licence</p>
      </footer>
    </main>
  );
}
