import { setTimeout as wait } from 'node:timers/promises';

// A trycloudflare URL can be issued well before its connector is reachable.
// Probe the same path and method as Moyasar. An empty event must be rejected
// by this particular relay, not by a different service or the Cloudflare edge.
export async function checkRelay({ url, marker }, {
  request = fetch, signal, timeoutMs = 90_000, retryMs = 1_500,
} = {}) {
  if (typeof url !== 'string' || !/^https:\/\/[a-z0-9-]+\.trycloudflare\.com\/moyasar\/[0-9a-f]{48}$/.test(url)
      || typeof marker !== 'string' || !/^[0-9a-f]{32}$/.test(marker)) {
    throw new Error('Invalid private relay registration');
  }
  const deadline = Date.now() + timeoutMs;
  let status = 'network error';
  while (Date.now() < deadline) {
    signal?.throwIfAborted();
    const timeout = AbortSignal.timeout(Math.max(1, Math.min(5_000, deadline - Date.now())));
    try {
      const reply = await request(url, {
        method: 'POST', body: '{}', headers: { 'Content-Type': 'application/json' },
        redirect: 'error', signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
      await reply.body?.cancel();
      signal?.throwIfAborted();
      if (reply.status === 401 && reply.headers.get('x-sawaa-relay') === marker) return;
      status = 'HTTP ' + reply.status;
    } catch {
      signal?.throwIfAborted();
      status = 'network error';
    }
    const remaining = deadline - Date.now();
    if (remaining > 0) await wait(Math.min(remaining, retryMs), undefined, { signal });
  }
  // Never log the private endpoint or original fetch errors.
  throw new Error(`Sandbox webhook relay not reachable through its public URL (${status})`);
}

export function isHostedDelivery(delivery, localPaymentId) {
  return typeof localPaymentId === 'string' && localPaymentId.length > 0
    && delivery.localPaymentId === localPaymentId && delivery.priorStatus === 'PENDING'
    && delivery.eventType === 'payment_paid' && delivery.httpStatus >= 200
    && delivery.httpStatus < 300 && delivery.skipped === false;
}
