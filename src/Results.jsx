import { useState } from 'react';

const TABS = { notBack: 'Not following you back', fans: 'Fans', mutuals: 'Mutuals' };
const PAGE = 100; // pagination keeps thousands of rows fast
const url = (name) => `https://www.instagram.com/${name}/`;
const date = (t) => (t ? new Date(t * 1000).toISOString().slice(0, 10) : '');

function download(rows, tab) {
  const csv = ['username,profile_url,date', ...rows.map((r) => `${r.name},${url(r.name)},${date(r.time)}`)].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = `${tab}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export default function Results({ result }) {
  const [tab, setTab] = useState('notBack');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('az');
  const [page, setPage] = useState(0);

  const q = query.trim().replace(/^@/, '').toLowerCase();
  const byName = (a, b) => a.name.localeCompare(b.name);
  const rows = result[tab].filter((r) => r.name.includes(q)).sort(
    sort === 'az' ? byName
      : sort === 'za' ? (a, b) => byName(b, a)
      : sort === 'new' ? (a, b) => b.time - a.time || byName(a, b)
      : (a, b) => (a.time || Infinity) - (b.time || Infinity) || byName(a, b));
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const current = Math.min(page, pages - 1);

  return (
    <section>
      <nav aria-label="Lists">
        {Object.entries(TABS).map(([key, label]) => (
          <button key={key} aria-pressed={tab === key} onClick={() => { setTab(key); setPage(0); }}>
            <b>{result[key].length.toLocaleString()}</b> {label}
          </button>
        ))}
      </nav>
      <div className="tools">
        <input type="search" placeholder="Search usernames" aria-label="Search usernames" value={query}
          onChange={(e) => { setQuery(e.target.value); setPage(0); }} />
        <select aria-label="Sort" value={sort} onChange={(e) => { setSort(e.target.value); setPage(0); }}>
          <option value="az">A to Z</option>
          <option value="za">Z to A</option>
          <option value="new">Newest follow first</option>
          <option value="old">Oldest follow first</option>
        </select>
        <button disabled={!result[tab].length} onClick={() => download(result[tab], tab)}>Download CSV</button>
      </div>
      {rows.length ? (
        <ul>
          {rows.slice(current * PAGE, (current + 1) * PAGE).map((r) => (
            <li key={r.name}>
              <a href={url(r.name)} target="_blank" rel="noopener noreferrer">@{r.name}</a>
              <time>{date(r.time)}</time>
            </li>
          ))}
        </ul>
      ) : <p>{q ? 'No usernames match your search.' : 'This list is empty.'}</p>}
      {pages > 1 && (
        <div className="tools">
          <button disabled={!current} onClick={() => setPage(current - 1)}>Previous</button>
          <span>Page {current + 1} of {pages}</span>
          <button disabled={current === pages - 1} onClick={() => setPage(current + 1)}>Next</button>
        </div>
      )}
    </section>
  );
}
