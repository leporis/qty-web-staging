const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const site = path.resolve(__dirname, '..');
const context = {window: {}};
vm.runInNewContext(fs.readFileSync(path.join(site, 'assets/qty-insight-briefings.js'), 'utf8'), context);
const {catalog, timeLabel} = context.window.QTYInsightBriefings;
const row = (id, title) => ({id, title, category: '사전관찰', body: '회귀 시험 원문'});

test('the published October 10 observation keeps its source ID, date and unknown time', () => {
  const rows = JSON.parse(fs.readFileSync(path.join(site, 'briefings/posts.json'), 'utf8'));
  const source = rows.find(post => post.id === '2026-10-10-5-295');
  const post = catalog(rows).posts.find(post => post.id === source.id);
  assert.equal(post.title, source.title);
  assert.equal(post.body, source.body);
  assert.equal(post.day, '2026-10-10');
  assert.equal(post.time, null);
  assert.equal(timeLabel(post), '시각 미기재');
});

test('timed and date-only headings preserve precision and stable ordering within the day', () => {
  const inputs = [row('d', '2026-02-01'), row('am', '2026-02-01 08:00 장전'),
    row('latest', '2026-02-02 08:00 장전'), row('d2', '2026-02-01 사전관찰'),
    row('pm', '2026-02-01 23:59 야간')];
  const {posts, excluded} = catalog(inputs);
  assert.equal(excluded, 0);
  assert.deepEqual(Array.from(posts, p => p.id), ['latest','pm','am','d','d2']);
  assert.equal(timeLabel(posts[1]), '23:59 KST');
  assert.equal(posts[3].time, null);
});

test('an ambiguous ID is excluded even if only one instance has a valid date', () => {
  const {posts, excluded} = catalog([row('same', '2026-12-01 섹터'),row('same','오류'),row('ok','2026-12-01 11:00 장중')]);
  assert.equal(excluded, 2);
  assert.deepEqual(Array.from(posts, p => p.id), ['ok']);
});

test('malformed dates, time-like prefixes, empty IDs and non-post data cannot imply a time', () => {
  const inputs = ['2026-02-29 09:00 제목','2026-13-01 제목','2026-12-01 09:60 제목',
    '2026-12-01 9:00 제목','2026-12-01 24:00 제목','2026-12-01 오후 3시 제목'].map((s,i)=>row(String(i),s));
  inputs.push(row(' ', '2026-10-10 게시'), null, row(3, '2026-10-10 게시'));
  const {posts,excluded} = catalog(inputs);
  assert.equal(posts.length, 0);
  assert.equal(excluded, inputs.length);
});
