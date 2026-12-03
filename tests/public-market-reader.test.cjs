const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const published = fs.readFileSync(path.join(root, 'workspace/publication-market.json'), 'utf8');
const scripts = ['qty-insight-read.js', 'qty-insight-market-contract.js'].map(name =>
  fs.readFileSync(path.join(root, 'assets', name), 'utf8')
);

async function readMarket(body, origin = 'https://example.test') {
  const context = vm.createContext({
    window: {}, location: { origin }, document: { baseURI: origin + '/workspace/market.html' },
    URL, AbortSignal, fetch: async () => new Response(body)
  });
  for (const script of scripts) vm.runInContext(script, context);
  return context.window.QTYInsightRead.read('market');
}

test('reads the published projection, preserving each independent source date', async () => {
  const { payload } = await readMarket(published);
  assert.deepEqual(JSON.parse(JSON.stringify(payload)), JSON.parse(published).payload);
});

test('rejects duplicate approval fields before ordinary JSON parsing discards them', async () => {
  const duplicate = published.replace(/"publication_approved"\s*:\s*true/, '"publication_approved":false,"publication_approved":true');
  assert.notEqual(duplicate, published);
  await assert.rejects(readMarket(duplicate), /BAD_PAYLOAD/);
});

test('rejects a domain date inconsistent with its own projection', async () => {
  const envelope = JSON.parse(published);
  envelope.payload.domains.market_amount.as_of = null;
  await assert.rejects(readMarket(JSON.stringify(envelope)), /BAD_PUBLICATION/);
});

test('requires the approved market view on the public site', async () => {
  const envelope = JSON.parse(published);
  delete envelope.payload.market_view_projection;
  await assert.rejects(readMarket(JSON.stringify(envelope)), /BAD_PUBLICATION/);
});

test('continues to read the original local API response', async () => {
  const payload = JSON.parse(published).payload;
  delete payload.market_view_projection;
  const result = await readMarket(JSON.stringify(payload), 'http://127.0.0.1:8765');
  assert.equal(result.mode, 'local');
  assert.deepEqual(JSON.parse(JSON.stringify(result.payload)), payload);
});
