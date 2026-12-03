const {test} = require('node:test');
const assert = require('node:assert/strict');
const {flowForBriefing} = require('../assets/qty-insight-briefing-flow');
const payload = {
  domains:{market_wide:{as_of:'2026-12-01', status:'VALUE'}},
  market_view_projection:{views:{sentiment:['원천이 발행한 수급 원문']}}
};
const date = '2026-12-02';
const asPublished = {published_at:date + 'T20:50:19+09:00', payload};
const issue = {day:date, time:'20:51'};

test('shows the approved view with both dates once it was available', () => {
  const result = flowForBriefing(issue, asPublished);
  assert.equal(result.nodes, payload.market_view_projection.views.sentiment);
  assert.ok(result.message.includes(payload.domains.market_wide.as_of));
  assert.ok(result.message.includes(asPublished.published_at));
});

test('archives with unknown time, earlier minutes, and ambiguous seconds stay empty', () => {
  for (const time of [null, '26:99', '20:49', '20:50']) {
    assert.equal(flowForBriefing({day:date, time}, asPublished).nodes, undefined);
  }
  const utc = {...asPublished, published_at:'2026-12-02T11:51:00Z'};
  assert.ok(flowForBriefing(issue, utc).nodes);
});

test('handles unavailable, undated, future-dated, and degraded sources independently', () => {
  const copy = structuredClone(asPublished);
  const wide = copy.payload.domains.market_wide;
  wide.status = 'DEGRADED';
  wide.as_of = date;
  assert.match(flowForBriefing(issue, copy).message, /일부 자료 제한/);
  for (const data of [{as_of:null}, {as_of:'2026-12-03'}, {as_of:date, status:'UNAVAILABLE'}]) {
    Object.assign(wide, data);
    assert.equal(flowForBriefing(issue, copy).nodes, undefined);
  }
});
