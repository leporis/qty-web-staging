const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({ window: {} });
for (const name of ['qty-insight-calendar-source.js', 'qty-insight-economic-schedule.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../assets', name), 'utf8'), context);
}
const source = context.window.QTYInsightCalendarSource;
const economic = context.window.QTYInsightEconomic;
const contract = 'CALENDAR_OBSERVATION_STREAM_V3';
function event(id, start, end, extra = {}) {
  return { event_id: id, title: id, event_type: 'CENTRAL_BANK', source_id: 'FED_FOMC',
    start_at: start, end_at: end, all_day: true, status: 'SCHEDULED', ...extra };
}
function envelope(items, start = '2030-01-01', end = '2030-03-31') {
  return { schema: 'QTY_INSIGHT_PUBLIC_CALENDAR_V1', publication_approved: true,
    source_contract: contract, published_at: '2030-01-01T12:00:00Z', coverage: { start, end },
    payload: { automatic_action: false, order_execution: false, items, count: items.length,
      canonical: { contract_id: contract, publish_id: 'a'.repeat(64), manifest_sha256: 'b'.repeat(64),
        as_of: '2030-01-01T12:00:00Z', freshness: 'UNVERIFIED' } } };
}
function assertSelection(feed, start, end, ids) {
  const p = source.project(feed, start, end);
  assert.deepEqual(Array.from(p.items, e => e.event_id), ids);
  assert.equal(p.count, ids.length);
  assert.deepEqual(Array.from(economic.project(feed.payload, start, end).rows, e => e.id), ids);
}

test('shows an inclusive confirmed range once per query, across year and month boundaries', () => {
  const feed = envelope([event('a', '2029-12-31', '2030-01-02'), event('b', '2030-01-31', '2030-02-02')]);
  assertSelection(feed, '2030-01-01', '2030-01-02', ['a']);
  assertSelection(feed, '2030-01-02', '2030-01-08', ['a']);
  assertSelection(feed, '2030-01-03', '2030-01-09', []);
  assertSelection(feed, '2030-02-01', '2030-02-01', ['b']);
  assertSelection(feed, '2030-02-02', '2030-02-02', ['b']);
  assertSelection(feed, '2030-02-03', '2030-02-09', []);
});

test('does not extend missing, reversed, invalid or inconsistently qualified ends', () => {
  const items = [event('a', '2030-02-01', null), event('b', '2030-02-01', '2030-01-31'),
    event('c', '2030-02-01', '2030-02-30'), event('d', '2030-02-01', '2030-02-02', { all_day: false }),
    event('e', '2030-02-01', '2030-02-02T12:00:00Z')];
  const feed = envelope(items);
  assertSelection(feed, '2030-02-01', '2030-02-01', ['a','b','c','d','e']);
  assertSelection(feed, '2030-02-02', '2030-03-01', []);
});

test('keeps UTC midnight conversion, date-only precision and source status independent', () => {
  const items = [
    event('a', '2030-01-31T19:05:00Z', null, { all_day: false, status: 'CANCELLED' }),
    event('b', '2030-02-01', '2030-02-02', { revision_no: 2, status: 'CORRECTED',
      source_published_at: '2030-01-15T01:09:00Z', publication_precision: 'MINUTE' })];
  const feed = envelope(items);
  assertSelection(feed, '2030-01-31', '2030-01-31', []);
  assertSelection(feed, '2030-02-01', '2030-02-01', ['a','b']);
  const rows = economic.project(feed.payload, '2030-02-01', '2030-02-01').rows;
  assert.equal(rows[0].date.clock, '04:05');
  assert.equal(rows[0].status, 'CANCELLED');
  assert.equal(rows[1].date.clock, null);
  assert.equal(rows[1].status, 'CORRECTED');
  assert.equal(source.project(feed, '2030-02-02', '2030-02-02').items[0], items[1]);
});

test('rejects unauthorized or uncovered queries, disjoint items and duplicate IDs', () => {
  const meeting = event('a', '2030-01-01', '2030-01-02');
  const feed = envelope([meeting], '2030-01-02', '2030-01-05');
  assert.throws(() => source.project(feed, '2030-01-01', '2030-01-02'));
  assert.throws(() => source.project({ ...feed, publication_approved: false }, '2030-01-02', '2030-01-02'));
  assert.throws(() => source.project(envelope([meeting], '2030-01-03', '2030-01-05'), '2030-01-03', '2030-01-04'));
  assert.throws(() => source.project(envelope([meeting,meeting]), '2030-01-02', '2030-01-02'));
});

test('a valid source-day edge cannot invalidate other covered events after KST conversion', () => {
  const rows = [event('overnight', '2030-01-31T19:05:00Z', null, { all_day: false }),
    event('local', '2030-01-31', null)];
  const feed = envelope(rows, '2030-01-01', '2030-01-31');
  assertSelection(feed, '2030-01-31', '2030-01-31', ['local']);
  assert.throws(() => source.project(feed, '2030-02-01', '2030-02-01'));
});
