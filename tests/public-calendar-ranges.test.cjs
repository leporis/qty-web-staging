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

function officialReference(id, match) {
  return { id, title: 'Test release', source_id: 'BLS_RELEASES', market: 'US',
    event_type: 'ECONOMIC_INDICATOR', source_tier: 'OFFICIAL_PRIMARY', event_status: 'PENDING',
    date_start: '2030-01-04', date_end: '2030-01-04', time_precision: 'EXACT_KST',
    source_url: 'https://example.test/release', kst_datetime: '2030-01-04T22:30:00+09:00',
    ...(match ? { canonical_event_id: match } : {}) };
}

function referencePayload(events) {
  return { publication_approved: true, payload: { canonical_authority: false, auto_update: false,
    schema: 'QTY_C01_OFFICIAL_SCHEDULE_REFERENCE_V1', verified_as_of_kst_date: '2030-01-01',
    event_count: events.length, events } };
}

test('counts a public reference once when its matching QTY source becomes available', () => {
  const current = envelope([event('qty-release', '2030-01-04T13:30:00Z', null, {
    all_day: false, market: 'US', event_type: 'ECONOMIC_INDICATOR', source_id: 'BLS_RELEASES',
    source_url: 'https://example.test/release' })]);
  current.references = { c01: referencePayload([officialReference('ref-a', 'qty-release'), officialReference('ref-b')]) };
  const { matched, events } = source.scheduleReferences(current);
  assert.equal(matched.get('qty-release').id, 'ref-a');
  assert.deepEqual(Array.from(events, r => r.id), ['ref-b']);
  const references = current.references.c01;
  references.payload.events[0].kst_datetime = '2030-01-04T21:30:00+09:00';
  assert.throws(() => source.scheduleReferences(current));
  references.publication_approved = false;
  assert.equal(source.scheduleReferences(current).matched.size, 0);
  assert.equal(source.scheduleReferences(current).events.length, 0);
});

test('rejects contradictory reference counts, repeated evidence IDs and invalid times', () => {
  const current = envelope([]);
  const original = officialReference('one');
  for (const payload of [
    { ...referencePayload([original]).payload, event_count: 2 },
    referencePayload([original, original]).payload,
    referencePayload([{ ...original, kst_datetime: '2030-01-04T27:80:00+09:00' }]).payload,
    referencePayload([{ ...original, source_tier: 'UNVERIFIED' }]).payload
  ]) {
    current.references = { c01: { publication_approved: true, payload } };
    assert.throws(() => source.scheduleReferences(current));
  }
});
