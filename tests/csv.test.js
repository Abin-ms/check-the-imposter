import { test } from 'node:test';
import assert from 'node:assert/strict';
import { csvCell, buildCsv, buildQueueList } from '../src/lib/instagram.js';

test('neutralizes every spreadsheet formula prefix before CSV quoting', () => {
  for (const prefix of ['=', '+', '-', '@', '\t', '\r']) {
    assert.equal(csvCell(`${prefix}payload`), `"'${prefix}payload"`);
  }
});

test('queue export is plain usernames, filtered by search and keep-list', () => {
  const rows = [{ username: 'alice' }, { username: 'bob' }, { username: 'alicia' }];
  assert.equal(buildQueueList(rows, 'ali', ['alice']), 'alicia');
  assert.equal(buildQueueList(rows), 'alice\nbob\nalicia');
});

test('queue export is empty for no matches or when every match is kept', () => {
  const rows = [{ username: 'alice' }];
  assert.equal(buildQueueList(rows, 'missing'), '');
  assert.equal(buildQueueList(rows, '', ['ALICE']), '');
});

test('quotes commas, quotes, and newlines while preserving CSV structure', () => {
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell('line1\nline2'), '"line1\nline2"');
  assert.equal(buildCsv([{ username: 'safe.name', timestamp: 12 }]),
    '\uFEFF"username","profile_url","followed_timestamp"\r\n"safe.name","https://www.instagram.com/safe.name/","12"');
});
