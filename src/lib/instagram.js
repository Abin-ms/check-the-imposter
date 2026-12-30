import { Inflate, strFromU8 } from "fflate";

export const MAX_FILE_BYTES = 100 * 1024 * 1024; // 100 MB per selected file
export const MAX_SELECTED_FILES = 100;
export const MAX_ZIP_BYTES = 50 * 1024 * 1024;
export const MAX_EXPANDED_ZIP_BYTES = 100 * 1024 * 1024;
const MAX_ZIP_ENTRIES = 2000;
const MAX_TOTAL_BYTES = 250 * 1024 * 1024;
const ZIP_ROOT = "connections/followers_and_following/";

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
    if (!previous || (record.timestamp ?? 0) > (previous.timestamp ?? 0)) byUsername.set(key, record);
  }
  return [...byUsername.values()];
}

function isSafeZipPath(name) {
  return !name.startsWith("/") && !/^[a-z]:\//i.test(name) && !name.includes("\\") &&
    !name.split("/").some((part) => part === ".." || part === ".");
}

function isFollowerFile(name) {
  return /^followers(?:_\d+)?\.json$/i.test(name);
}

function isFollowingFile(name) {
  return /^following\.json$/i.test(name);
}

function readU16(view, offset) { return view.getUint16(offset, true); }
function readU32(view, offset) { return view.getUint32(offset, true); }

async function findZipEntries(file) {
  const tailStart = Math.max(0, file.size - 65557);
  const tail = new DataView(await file.slice(tailStart).arrayBuffer());
  let end = -1;
  for (let i = tail.byteLength - 22; i >= 0; i--) {
    if (readU32(tail, i) === 0x06054b50) { end = i; break; }
  }
  if (end < 0) throw new Error("This ZIP is missing its central directory or is not a supported ZIP file.");
  const entryCount = readU16(tail, end + 10);
  const directorySize = readU32(tail, end + 12);
  const directoryOffset = readU32(tail, end + 16);
  if (entryCount > MAX_ZIP_ENTRIES) throw new Error(`The ZIP contains more than ${MAX_ZIP_ENTRIES} entries.`);
  if (directoryOffset + directorySize > file.size) throw new Error("The ZIP central directory is invalid.");

  const bytes = new DataView(await file.slice(directoryOffset, directoryOffset + directorySize).arrayBuffer());
  const decoder = new TextDecoder();
  const entries = [];
  let offset = 0;
  for (let i = 0; i < entryCount; i++) {
    if (readU32(bytes, offset) !== 0x02014b50) throw new Error("The ZIP central directory is invalid.");
    const flags = readU16(bytes, offset + 8);
    const nameLength = readU16(bytes, offset + 28);
    const extraLength = readU16(bytes, offset + 30);
    const commentLength = readU16(bytes, offset + 32);
    const localOffset = readU32(bytes, offset + 42);
    const nameBytes = new Uint8Array(bytes.buffer, bytes.byteOffset + offset + 46, nameLength);
    const name = decoder.decode(nameBytes);
    if (!isSafeZipPath(name)) throw new Error("The ZIP contains an absolute or path-traversing entry name.");
    const selectedPath = name.startsWith(ZIP_ROOT) ? name.slice(ZIP_ROOT.length) : "";
    const selected = !name.endsWith("/") &&
      selectedPath && !selectedPath.includes("/") &&
      (isFollowerFile(selectedPath) || isFollowingFile(selectedPath));
    if (selected) {
      if (flags & 1) throw new Error("Password-protected ZIP entries are not supported.");
      entries.push({ name, localOffset, compressedSize: readU32(bytes, offset + 20), method: readU16(bytes, offset + 10) });
    }
    offset += 46 + nameLength + extraLength + commentLength;
  }
  if (entries.length > MAX_SELECTED_FILES) throw new Error(`The ZIP contains more than ${MAX_SELECTED_FILES} follower/following files.`);
  return entries;
}

async function readZip(file, onProgress = () => {}) {
  if (file.size > MAX_ZIP_BYTES) throw new Error("ZIP is over 50 MB. Export only Followers and following, then try again.");
  const wanted = await findZipEntries(file);
  const followerFiles = wanted.filter((entry) => isFollowerFile(entry.name.slice(ZIP_ROOT.length)));
  const followingFile = wanted.find((entry) => isFollowingFile(entry.name.slice(ZIP_ROOT.length)));
  if (!followerFiles.length || !followingFile) {
    throw new Error(`This ZIP must contain followers_*.json and following.json under ${ZIP_ROOT}.`);
  }

  const textByName = new Map();
  let expanded = 0;
  for (const [entryIndex, entry] of wanted.entries()) {
    const local = new DataView(await file.slice(entry.localOffset, entry.localOffset + 30).arrayBuffer());
    if (readU32(local, 0) !== 0x04034b50) throw new Error("The ZIP contains an invalid file header.");
    const nameLength = readU16(local, 26);
    const extraLength = readU16(local, 28);
    const dataStart = entry.localOffset + 30 + nameLength + extraLength;
    if (dataStart + entry.compressedSize > file.size) throw new Error("The ZIP entry extends beyond the archive.");
    const chunks = [];
    let length = 0;
    const pushOutput = (chunk, final) => {
      if (chunk) {
        length += chunk.byteLength;
        expanded += chunk.byteLength;
        if (length > MAX_FILE_BYTES || expanded > MAX_EXPANDED_ZIP_BYTES) {
          throw new Error("The ZIP contains JSON data larger than the 100 MB per-file or aggregate safety limit.");
        }
        chunks.push(chunk);
      }
      if (final) {
        const output = new Uint8Array(length);
        let at = 0;
        for (const part of chunks) { output.set(part, at); at += part.byteLength; }
        textByName.set(entry.name, strFromU8(output));
      }
    };
    if (entry.method === 0) {
      for (let start = dataStart; start < dataStart + entry.compressedSize; start += 64 * 1024) {
        pushOutput(new Uint8Array(await file.slice(start, Math.min(start + 64 * 1024, dataStart + entry.compressedSize)).arrayBuffer()),
          start + 64 * 1024 >= dataStart + entry.compressedSize);
      }
    } else if (entry.method === 8) {
      const inflater = new Inflate();
      inflater.ondata = pushOutput;
      for (let start = dataStart; start < dataStart + entry.compressedSize; start += 64 * 1024) {
        inflater.push(new Uint8Array(await file.slice(start, Math.min(start + 64 * 1024, dataStart + entry.compressedSize)).arrayBuffer()),
          start + 64 * 1024 >= dataStart + entry.compressedSize);
      }
    } else {
      throw new Error(`Unsupported ZIP compression method ${entry.method}.`);
    }
    onProgress((entryIndex + 1) / wanted.length);
  }
  const followers = [];
  for (const entry of followerFiles) followers.push(...parseListJson(textByName.get(entry.name) ?? "", entry.name));
  const following = parseListJson(textByName.get(followingFile.name) ?? "", followingFile.name);
  onProgress(1);
  return { followers: mergeUnique(followers), following: mergeUnique(following) };
}

async function readIndividualFiles(files, onProgress = () => {}) {
  const followerFiles = files.filter((file) => /^followers(?:_\d+)?\.json$/i.test(file.name));
  const followingFile = files.find((file) => /^following\.json$/i.test(file.name));
  if (!followerFiles.length || !followingFile) {
    throw new Error("Select at least one followers_1.json file and the following.json file. Include every followers_2.json, followers_3.json, etc. file too.");
  }
  const followers = [];
  let completed = 0;
  const count = followerFiles.length + 1;
  for (const file of followerFiles) {
    followers.push(...parseListJson(await file.text(), file.name));
    onProgress(++completed / count);
  }
  const following = mergeUnique(parseListJson(await followingFile.text(), followingFile.name));
  onProgress(1);
  return {
    followers: mergeUnique(followers),
    following
  };
}

export async function importInstagramFiles(fileList, onProgress = () => {}) {
  const files = [...fileList];
  if (!files.length) throw new Error("Choose an Instagram ZIP or JSON files first.");
  if (files.length > MAX_SELECTED_FILES) throw new Error(`Select no more than ${MAX_SELECTED_FILES} files at a time.`);
  const identities = files.map((file) => file.name.toLowerCase());
  if (new Set(identities).size !== identities.length) throw new Error("The selection contains duplicate or ambiguous filenames. Select each export file only once.");
  const totalSize = files.reduce((sum, file) => sum + file.size, 0);
  if (files.some((file) => file.size > MAX_FILE_BYTES)) {
    throw new Error("A selected file is larger than the 100 MB safety limit. Try downloading only Followers and following.");
  }
  if (totalSize > MAX_TOTAL_BYTES) throw new Error("The selected files exceed the 250 MB total safety limit.");

  if (files.length === 1 && /\.zip$/i.test(files[0].name)) {
    return readZip(files[0], onProgress);
  }
  if (files.some((file) => /\.zip$/i.test(file.name))) {
    throw new Error("Upload one ZIP by itself, or select individual JSON files. Do not mix ZIP and JSON files.");
  }
  onProgress(0.2);
  return readIndividualFiles(files, onProgress);
}

export function compareAccounts({ followers, following }) {
  const followerMap = new Map(followers.map((x) => [x.username.toLowerCase(), x]));
  const followingMap = new Map(following.map((x) => [x.username.toLowerCase(), x]));
  // Instagram exports can represent deleted accounts with a __deleted__ username placeholder.
  const notFollowingBack = following.filter((x) => !/^__deleted__/i.test(x.username) && !followerMap.has(x.username.toLowerCase()));
  const fans = followers.filter((x) => !followingMap.has(x.username.toLowerCase()));
  const mutuals = following.filter((x) => followerMap.has(x.username.toLowerCase()));
  return { notFollowingBack, fans, mutuals };
}

export function csvCell(value) {
  let text = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function buildCsv(list) {
  const rows = [["username", "profile_url", "followed_timestamp"], ...list.map((item) => [
    item.username, `https://www.instagram.com/${item.username}/`, item.timestamp ?? ""
  ])];
  return "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}

export function buildQueueList(list, search = "", keepList = []) {
  const query = search.trim().replace(/^@/, "").toLowerCase();
  const kept = new Set(keepList.map((name) => name.toLowerCase()));
  return list
    .filter((item) => /^[A-Za-z0-9._]{1,30}$/.test(item.username) && item.username.toLowerCase().includes(query) && !kept.has(item.username.toLowerCase()))
    .map((item) => item.username)
    .join("\n");
}

export function downloadQueueList(list, search = "", keepList = []) {
  const text = buildQueueList(list, search, keepList);
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = "not-following-back.txt";
  anchor.click();
  URL.revokeObjectURL(objectUrl);
}

export function downloadCsv(list, filename) {
  const csv = buildCsv(list);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
