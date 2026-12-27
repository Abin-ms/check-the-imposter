import JSZip from "jszip";

export const MAX_FILE_BYTES = 100 * 1024 * 1024; // 100 MB per selected file
const MAX_TOTAL_BYTES = 250 * 1024 * 1024;      // 250 MB across one import
const MAX_EXPANDED_ZIP_BYTES = 250 * 1024 * 1024; // Limit ZIP expansion to reduce zip-bomb risk

function cleanUsername(value) {
  if (typeof value !== "string") return null;
  let username = value.trim().replace(/^@/, "");
  // Instagram usernames are URL-safe; reject labels, URLs and empty values.
  username = username.replace(/\/+$/, "");
  if (username.includes("instagram.com/")) {
    username = username.split("instagram.com/").pop().split(/[/?#]/)[0];
  }
  return /^[A-Za-z0-9._]{1,30}$/.test(username) ? username : null;
}

function timestampFrom(entry, item) {
  const candidates = [
    entry?.timestamp, entry?.followed_at, entry?.created_at,
    item?.timestamp, item?.followed_at
  ];
  for (const value of candidates) {
    const number = Number(value);
    if (Number.isFinite(number) && number > 0) return number;
  }
  return null;
}

/**
 * Instagram has changed export wrappers over time. This walks common arrays and
 * extracts usernames from string_list_data, title, value, href, or username.
 */
function extractEntries(payload) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];

  const preferredKeys = [
    "relationships_following", "relationships_followers", "following",
    "followers", "accounts", "data", "results"
  ];
  for (const key of preferredKeys) {
    if (Array.isArray(payload[key])) return payload[key];
  }
  // Some exports wrap the list one level deeper.
  for (const value of Object.values(payload)) {
    if (Array.isArray(value)) return value;
  }
  return [];
}

function parseListJson(text, filename) {
  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    if (/^\s*<!doctype html|^\s*<html/i.test(text)) {
      throw new Error(`${filename} appears to be HTML. In Instagram's download settings, choose JSON rather than HTML.`);
    }
    throw new Error(`${filename} is not valid JSON. Please request or select a JSON export.`);
  }

  const rawEntries = extractEntries(payload);
  if (!rawEntries.length && !(Array.isArray(payload) && payload.length === 0)) {
    // An empty list is valid only if the file has a recognizable list key.
    const hasKnownList = payload && typeof payload === "object" &&
      ["relationships_following", "relationships_followers", "following", "followers", "accounts", "data", "results"]
        .some((key) => Array.isArray(payload[key]));
    if (!hasKnownList) throw new Error(`Could not recognise the Instagram data structure in ${filename}. Use the Followers and following JSON export.`);
  }

  const result = [];
  for (const item of rawEntries) {
    if (!item || typeof item !== "object") continue;
    const stringData = Array.isArray(item.string_list_data) ? item.string_list_data : [];
    const candidates = [
      item.username, item.title, item.value, item.href,
      ...stringData.flatMap((entry) => [entry?.value, entry?.href])
    ];
    let username = null;
    for (const candidate of candidates) {
      username = cleanUsername(candidate);
      if (username) break;
    }
    if (!username) continue;
    const timestamp = timestampFrom(item, stringData[0]);
    result.push({ username, timestamp });
  }

  // If the file had records but none looked like accounts, fail instead of silently showing zero.
  if (rawEntries.length > 0 && result.length === 0) {
    throw new Error(`No Instagram usernames were found in ${filename}. Make sure this is a Followers and following JSON file.`);
  }
  return result;
}

function mergeUnique(records) {
  const byUsername = new Map();
  for (const record of records) {
    const key = record.username.toLowerCase();
    const previous = byUsername.get(key);
    if (!previous || (!previous.timestamp && record.timestamp)) byUsername.set(key, record);
  }
  return [...byUsername.values()];
}

function isFollowerFile(name) {
  return /(^|\/)followers(?:_\d+)?\.json$/i.test(name);
}

function isFollowingFile(name) {
  return /(^|\/)following\.json$/i.test(name);
}

async function readZip(file) {
  const zip = await JSZip.loadAsync(file, { checkCRC32: true });
  const followerFiles = [];
  let followingFile = null;
  let expandedBytes = 0;

  for (const [path, entry] of Object.entries(zip.files)) {
    if (entry.dir) continue;
    const normalized = path.replace(/\\/g, "/");
    if (!isFollowerFile(normalized) && !isFollowingFile(normalized)) continue;

    // JSZip exposes the central-directory uncompressed size on the entry.
    // Check it before decompressing any selected JSON file.
    const uncompressedSize = entry._data?.uncompressedSize ?? 0;
    expandedBytes += uncompressedSize;
    if (uncompressedSize > MAX_FILE_BYTES || expandedBytes > MAX_EXPANDED_ZIP_BYTES) {
      throw new Error("The ZIP contains JSON data that expands beyond the safety limit. Request only Followers and following, then try again.");
    }
    if (isFollowerFile(normalized)) followerFiles.push(entry);
    if (isFollowingFile(normalized)) followingFile = entry;
  }
  if (!followerFiles.length || !followingFile) {
    throw new Error("This ZIP does not contain both followers_1.json (or followers.json) and following.json. Re-download Followers and following in JSON format.");
  }

  const followers = [];
  for (const entry of followerFiles) {
    followers.push(...parseListJson(await entry.async("string"), entry.name));
  }
  const following = parseListJson(await followingFile.async("string"), followingFile.name);
  return { followers: mergeUnique(followers), following: mergeUnique(following) };
}

async function readIndividualFiles(files) {
  const followerFiles = files.filter((file) => /^followers(?:_\d+)?\.json$/i.test(file.name));
  const followingFile = files.find((file) => /^following\.json$/i.test(file.name));
  if (!followerFiles.length || !followingFile) {
    throw new Error("Select at least one followers_1.json file and the following.json file. Include every followers_2.json, followers_3.json, etc. file too.");
  }
  const followers = [];
  for (const file of followerFiles) {
    followers.push(...parseListJson(await file.text(), file.name));
  }
  return {
    followers: mergeUnique(followers),
    following: mergeUnique(parseListJson(await followingFile.text(), followingFile.name))
  };
}

export async function importInstagramFiles(fileList) {
  const files = [...fileList];
  if (!files.length) throw new Error("Choose an Instagram ZIP or JSON files first.");
  const totalSize = files.reduce((sum, file) => sum + file.size, 0);
  if (files.some((file) => file.size > MAX_FILE_BYTES)) {
    throw new Error("A selected file is larger than the 100 MB safety limit. Try downloading only Followers and following.");
  }
  if (totalSize > MAX_TOTAL_BYTES) throw new Error("The selected files exceed the 250 MB total safety limit.");

  if (files.length === 1 && /\.zip$/i.test(files[0].name)) {
    return readZip(files[0]);
  }
  if (files.some((file) => /\.zip$/i.test(file.name))) {
    throw new Error("Upload one ZIP by itself, or select individual JSON files. Do not mix ZIP and JSON files.");
  }
  return readIndividualFiles(files);
}

export function compareAccounts({ followers, following }) {
  const followerMap = new Map(followers.map((x) => [x.username.toLowerCase(), x]));
  const followingMap = new Map(following.map((x) => [x.username.toLowerCase(), x]));
  const notFollowingBack = following.filter((x) => !followerMap.has(x.username.toLowerCase()));
  const fans = followers.filter((x) => !followingMap.has(x.username.toLowerCase()));
  const mutuals = following.filter((x) => followerMap.has(x.username.toLowerCase()));
  return { notFollowingBack, fans, mutuals };
}

export function downloadCsv(list, filename) {
  const quote = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
  const rows = [["username", "profile_url", "followed_timestamp"], ...list.map((item) => [
    item.username, `https://www.instagram.com/${item.username}/`, item.timestamp ?? ""
  ])];
  const csv = "\uFEFF" + rows.map((row) => row.map(quote).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}