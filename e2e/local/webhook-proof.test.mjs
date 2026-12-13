import test from 'node:test';
import assert from 'node:assert/strict';
import * as proof from './webhook-proof.mjs';

const url = 'https://example.trycloudflare.com/moyasar/' + 'a'.repeat(48);
const marker = 'b'.repeat(32);
const response = (status, id) => new Response(null, { status, headers: id ? { 'x-sawaa-relay': id } : {} });

test('a local listener, Cloudflare error or a different responder cannot prove public reachability', async () => {
  for (const reply of [response(530), response(200), response(401), response(401, 'other')]) {
    await assert.rejects(proof.checkRelay({ url, marker }, { request: async () => reply, timeoutMs: 25 }), /not reachable/);
  }
});

test('readiness requires a round trip through the exact public route without credentials or redirects', async () => {
  let calls = 0;
  await proof.checkRelay({ url, marker }, { request: async (input, init) => {
    calls++;
    assert.equal(input, url);
    assert.equal(init.method, 'POST');
    assert.equal(init.redirect, 'error');
    assert.equal(init.body, '{}');
    assert.equal(new Headers(init.headers).has('authorization'), false);
    return response(401, marker);
  } });
  assert.equal(calls, 1);
});

test('a cold tunnel can become ready before the deadline; a stopped one cannot register', async () => {
  let calls = 0;
  await proof.checkRelay({ url, marker }, { request: async () => ++calls === 1 ? response(530) : response(401, marker), retryMs: 1 });
  assert.equal(calls, 2);
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(proof.checkRelay({ url, marker }, { signal: controller.signal, request: async () => { calls++; } }));
  assert.equal(calls, 2);
});

test('untrusted destinations and missing relay identity never trigger a request', async () => {
  let calls = 0;
  for (const target of [{url: 'http://localhost', marker}, {url: url + '?other', marker}, {url}, {url: url.replace('.com/', '.com.invalid/'), marker}]) {
    await assert.rejects(proof.checkRelay(target, { request: async () => { calls++; } }));
  }
  assert.equal(calls, 0);
});

test('only a paid delivery accepted for this pending local attempt counts as settlement evidence', () => {
  const event = { localPaymentId: 'mine', eventType: 'payment_paid', httpStatus: 200, skipped: false, priorStatus: 'PENDING' };
  assert.equal(proof.isHostedDelivery(event, 'mine'), true);
  for (const change of [{ localPaymentId: 'another' }, { localPaymentId: undefined }, { eventType: 'payment_failed' },
    { httpStatus: 503 }, { skipped: true }, { skipped: undefined }, { priorStatus: 'COMPLETED' }]) {
    assert.equal(proof.isHostedDelivery({ ...event, ...change }, 'mine'), false);
  }
});
