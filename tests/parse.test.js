import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import JSZip from 'jszip';
import { analyse, parseList } from '../src/parse.js';

const file = (name, text) => ({ name, size: text.length, text: async () => text });
const sample = (name) => file(name, readFileSync(new URL(`../samples/${name}`, import.meta.url), 'utf8'));
const names = (list) => list.map((a) => a.name).sort();
const all = () => ['followers_1.json', 'followers_2.json', 'following.json'].map(sample);

test('merges follower files and removes duplicates', async () => {
  const r = await analyse(all());
  assert.deepEqual(names(r.notBack), ['imposter.one']);
  assert.deepEqual(names(r.fans), ['fan_only']);
  assert.deepEqual(names(r.mutuals), ['asha.k', 'ravi_m']);
});
test('empty lists are valid', async () => {
  const r = await analyse([file('followers_1.json', '[]'), file('following.json', '{"relationships_following":[]}')]);
  assert.equal(r.notBack.length + r.fans.length + r.mutuals.length, 0);
});
test('large account across two files', async () => {
  const make = (a, b) => JSON.stringify(Array.from({ length: b - a }, (_, i) => ({ string_list_data: [{ value: `u${a + i}` }] })));
  const following = `{"relationships_following":${make(0, 12000)}}`;
  const r = await analyse([file('followers_1.json', make(0, 5000)), file('followers_2.json', make(5000, 10000)), file('following.json', following)]);
  assert.equal(r.mutuals.length, 10000);
  assert.equal(r.notBack.length, 2000);
});
test('reads a ZIP', async () => {
  const zip = new JSZip();
  for (const f of all()) zip.file(`connections/followers_and_following/${f.name}`, await f.text());
  const bytes = await zip.generateAsync({ type: 'uint8array' });
  const r = await analyse([{ name: 'x.zip', size: bytes.length, arrayBuffer: async () => bytes }]);
  assert.deepEqual(names(r.notBack), ['imposter.one']);
});
test('rejects wrong format, HTML and a missing file', async () => {
  assert.throws(() => parseList('{"something_else":[]}', 'following', 'f'), /recognises/);
  assert.throws(() => parseList('<html>', 'followers', 'f'), /HTML/);
  await assert.rejects(analyse([sample('following.json')]), /Missing the followers/);
});
