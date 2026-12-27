import { test } from 'node:test';
import assert from 'node:assert/strict';
import { browserFile, falsifyUncompressedSize, makeZip } from './zip-fixture.js';
import { importInstagramFiles } from '../src/lib/instagram.js';

test('rejects actual expanded bytes even when ZIP metadata under-reports them', async () => {
  const oversizedJson = `[]${' '.repeat(100 * 1024 * 1024 + 1)}`;
  const archive = makeZip({
    'connections/followers_and_following/followers_1.json': oversizedJson,
    'connections/followers_and_following/following.json': '[]'
  });
  const falsified = falsifyUncompressedSize(archive, 1);
  await assert.rejects(
    importInstagramFiles([browserFile('tampered.zip', falsified)]),
    /100 MB per-file or aggregate safety limit/
  );
});

test('reads only expected list entries under the Instagram export directory', async () => {
  const archive = makeZip({
    'irrelevant/large.txt': 'not a relationship file',
    'connections/followers_and_following/followers_1.json': '[]',
    'connections/followers_and_following/following.json': '[]',
    '../connections/followers_and_following/followers_2.json': '[]'
  });
  const result = await importInstagramFiles([browserFile('filtered.zip', archive)]);
  assert.equal(result.followers.length, 0);
  assert.equal(result.following.length, 0);
});
