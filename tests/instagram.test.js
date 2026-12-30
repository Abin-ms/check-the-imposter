import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { compareAccounts, importInstagramFiles } from '../src/lib/instagram.js';
import { browserFile, makeZip } from './zip-fixture.js';

const jsonFile = (name, data) => {
  const text = typeof data === 'string' ? data : JSON.stringify(data);
  return { name, size: Buffer.byteLength(text), lastModified: 1, text: async () => text };
};
const account = (username, timestamp = 0) => ({ title: username, string_list_data: [{ value: username, timestamp }] });
const names = (list) => list.map((item) => item.username.toLowerCase()).sort();

test('sample set logic identifies bob, diana, and three mutuals', async () => {
  const files = await Promise.all(['followers_1.json', 'followers_2.json', 'following.json'].map(async (name) =>
    jsonFile(name, await readFile(new URL(`../samples/${name}`, import.meta.url), 'utf8'))));
  const source = await importInstagramFiles(files);
  const result = compareAccounts(source);
  assert.deepEqual(names(result.notFollowingBack), ['bob']);
  assert.deepEqual(names(result.fans), ['diana']);
  assert.deepEqual(names(result.mutuals), ['alice', 'charlie', 'duplicate']);
});

test('fake ZIP is importable and produces deterministic demo results', async () => {
  const archive = await readFile(new URL('../samples/fake-instagram-export.zip', import.meta.url));
  const source = await importInstagramFiles([browserFile('fake-instagram-export.zip', archive)]);
  const result = compareAccounts(source);
  assert.deepEqual(names(result.notFollowingBack), ['demo_bob']);
  assert.deepEqual(names(result.fans), ['demo_diana']);
  assert.deepEqual(names(result.mutuals), ['demo_alice', 'demo_charlie']);
});

test('deleted-account placeholders are excluded from not-following-back results', () => {
  const result = compareAccounts({
    followers: [],
    following: [{ username: 'regular_account' }, { username: '__deleted__abc123' }]
  });
  assert.deepEqual(names(result.notFollowingBack), ['regular_account']);
});

test('merges multiple follower parts and removes duplicates ignoring case', async () => {
  const source = await importInstagramFiles([
    jsonFile('followers_1.json', [account('Alice', 1)]),
    jsonFile('followers_2.json', [account('alice', 2), account('fan')]),
    jsonFile('following.json', [account('ALICE'), account('other')])
  ]);
  assert.deepEqual(names(source.followers), ['alice', 'fan']);
  assert.equal(source.followers.find((item) => item.username === 'alice').timestamp, 2);
  const result = compareAccounts(source);
  assert.deepEqual(names(result.notFollowingBack), ['other']);
  assert.deepEqual(names(result.fans), ['fan']);
});

test('accepts empty recognized lists', async () => {
  const source = await importInstagramFiles([jsonFile('followers_1.json', []), jsonFile('following.json', { relationships_following: [] })]);
  assert.equal(compareAccounts(source).mutuals.length, 0);
});

test('rejects HTML renamed JSON and invalid JSON with readable errors', async () => {
  await assert.rejects(importInstagramFiles([jsonFile('followers_1.json', '<!doctype html><html></html>'), jsonFile('following.json', [])]), /HTML/);
  await assert.rejects(importInstagramFiles([jsonFile('followers_1.json', '{bad'), jsonFile('following.json', [])]), /not valid JSON/);
});

test('rejects a missing required list', async () => {
  await assert.rejects(importInstagramFiles([jsonFile('followers_1.json', [])]), /following\.json/);
});

test('prototype pollution keys do not mutate object prototypes', async () => {
  const payload = JSON.parse('{"relationships_followers":[{"title":"safe.user"}],"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}');
  const source = await importInstagramFiles([jsonFile('followers_1.json', payload), jsonFile('following.json', [])]);
  assert.deepEqual(names(source.followers), ['safe.user']);
  assert.equal(({}).polluted, undefined);
});

test('rejects XSS-style usernames before rendering or link generation', async () => {
  await assert.rejects(
    importInstagramFiles([jsonFile('followers_1.json', [account('<img src=x onerror=alert(1)>')]), jsonFile('following.json', [])]),
    /No Instagram usernames were found/
  );
});

test('rejects path traversal and otherwise reads correctly scoped ZIP entries', async () => {
  const unsafe = makeZip({
    '../connections/followers_and_following/followers_2.json': JSON.stringify([account('evil')])
  });
  await assert.rejects(importInstagramFiles([browserFile('unsafe.zip', unsafe)]), /path-traversing/);
  const absolute = makeZip({
    'C:/connections/followers_and_following/followers_2.json': JSON.stringify([account('evil')])
  });
  await assert.rejects(importInstagramFiles([browserFile('absolute.zip', absolute)]), /path-traversing/);
  const archive = makeZip({
    'unrelated/ignored.txt': 'payload',
    'connections/followers_and_following/followers_1.json': JSON.stringify([account('alice')]),
    'connections/followers_and_following/following.json': JSON.stringify([account('bob')])
  });
  const source = await importInstagramFiles([browserFile('export.zip', archive)]);
  assert.deepEqual(names(source.followers), ['alice']);
  assert.deepEqual(names(source.following), ['bob']);
});

test('rejects duplicate file selections and more than 100 selected files', async () => {
  const follower = jsonFile('followers_1.json', []);
  await assert.rejects(importInstagramFiles([follower, { ...follower }]), /duplicate or ambiguous filenames/);
  const many = Array.from({ length: 101 }, (_, index) => jsonFile(`followers_${index + 1}.json`, []));
  await assert.rejects(importInstagramFiles(many), /no more than 100 files/);
});
