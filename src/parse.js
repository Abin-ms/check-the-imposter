import JSZip from 'jszip';

const MB = 1024 * 1024;
export const LIMITS = { zip: 200 * MB, json: 20 * MB, files: 100 };
const FOLLOWERS = /^followers(_\d+)?( ?\(\d+\))?\.json$/i;
const FOLLOWING = /^following( ?\(\d+\))?\.json$/i;
const HTML = /^(followers(_\d+)?|following)( ?\(\d+\))?\.html?$/i;
const HTML_HELP = 'This is an HTML export. Request your data again and choose the format JSON.';

/** Turns one Instagram entry into {name, time}, or null. Tolerates several shapes. */
function toAccount(item) {
  const d = item?.string_list_data?.[0] ?? item ?? {};
  const fromUrl = String(d.href ?? item?.href ?? '').match(/instagram\.com\/(?:_u\/)?([^/?#]+)/i)?.[1];
  const name = [d.value, d.username, item?.title, item?.username, fromUrl]
    .find((v) => typeof v === 'string' && v.trim())?.trim().toLowerCase();
  // Strict check: only valid usernames ever reach a link or a CSV.
  if (!name || !/^[a-z0-9._]{1,30}$/.test(name)) return null;
  return { name, time: Number(d.timestamp ?? item?.timestamp) || 0 };
}

export function parseList(text, kind, file) {
  if (/^\s*</.test(text)) throw new Error(HTML_HELP);
  let data;
  try { data = JSON.parse(text.replace(/^\uFEFF/, '')); }
  catch { throw new Error(`${file} is not valid JSON. Download it again.`); }
  const list = Array.isArray(data) ? data
    : data?.[`relationships_${kind}`] ?? data?.[kind] ?? data?.[`${kind}_list`];
  const accounts = Array.isArray(list) ? list.map(toAccount).filter(Boolean) : null;
  if (!accounts || (list.length && !accounts.length))
    throw new Error(`${file} is not in a ${kind} format this app recognises.`);
  return accounts;
}

/** Unpacks one ZIP entry in memory, stopping as soon as it passes the size cap. */
const readEntry = (entry) => new Promise((resolve, reject) => {
  let out = '';
  const stream = entry.internalStream('string');
  stream.on('data', (chunk) => {
    out += chunk;
    if (out.length > LIMITS.json) { stream.pause(); out = ''; reject(new Error('A file in the ZIP is too large.')); }
  }).on('error', reject).on('end', () => resolve(out)).resume();
});

const base = (path) => path.split('/').pop();

async function collect(files) {
  const found = [];
  for (const file of files) {
    if (/\.zip$/i.test(file.name)) {
      if (file.size > LIMITS.zip) throw new Error('ZIP is over 200 MB. Export only "Followers and following".');
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const entries = Object.values(zip.files).filter((e) => !e.dir);
      const wanted = entries.filter((e) => FOLLOWERS.test(base(e.name)) || FOLLOWING.test(base(e.name)));
      if (!wanted.length && entries.some((e) => HTML.test(base(e.name)))) throw new Error(HTML_HELP);
      if (wanted.length > LIMITS.files) throw new Error('Too many list files in this ZIP.');
      for (const e of wanted) found.push({ name: base(e.name), text: await readEntry(e) });
    } else {
      if (HTML.test(file.name) || /\.html?$/i.test(file.name)) throw new Error(HTML_HELP);
      if (file.size > LIMITS.json) throw new Error(`${file.name} is over 20 MB.`);
      found.push({ name: file.name, text: await file.text() });
    }
  }
  return found;
}

/** Removes duplicates, keeping the newest timestamp. */
function unique(list) {
  const map = new Map();
  for (const a of list) if (!map.has(a.name) || a.time > map.get(a.name).time) map.set(a.name, a);
  return [...map.values()];
}

export function compare(followers, following) {
  const a = unique(followers), b = unique(following);
  const inA = new Set(a.map((x) => x.name)), inB = new Set(b.map((x) => x.name));
  return {
    notBack: b.filter((x) => !inA.has(x.name)),
    fans: a.filter((x) => !inB.has(x.name)),
    mutuals: b.filter((x) => inA.has(x.name)),
  };
}

export async function analyse(files) {
  const followers = [], following = [];
  let hasFollowers = false, hasFollowing = false;
  for (const { name, text } of await collect(files)) {
    // Fall back to the content when a file has been renamed.
    const isFollowing = FOLLOWING.test(name) || (!FOLLOWERS.test(name) && text.includes('"relationships_following"'));
    const list = parseList(text, isFollowing ? 'following' : 'followers', name);
    for (const account of list) (isFollowing ? following : followers).push(account);
    if (isFollowing) hasFollowing = true; else hasFollowers = true;
  }
  if (!hasFollowers || !hasFollowing)
    throw new Error(`Missing the ${hasFollowers ? 'following' : 'followers'} file. Add both lists together.`);
  return compare(followers, following);
}
