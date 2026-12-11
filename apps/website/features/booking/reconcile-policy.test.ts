import { describe, it, expect } from 'vitest';
import { resolveConfirmPhase, shouldReconcile } from './reconcile-policy';

describe('shouldReconcile', () => {
  it('is true only on attempts 3 and 8 while pending', () => {
    const hits = Array.from({ length: 10 }, (_, i) => i + 1).filter((n) => shouldReconcile(n, true));
    expect(hits).toEqual([3, 8]);
  });

  it('is false when not pending', () => {
    expect(shouldReconcile(3, false)).toBe(false);
    expect(shouldReconcile(8, false)).toBe(false);
  });

  it('is false once two calls were made', () => {
    expect(shouldReconcile(3, true, 2)).toBe(false);
    expect(shouldReconcile(8, true, 1)).toBe(true);
  });
});

describe('resolveConfirmPhase', () => {
  it.each([
    ['CONFIRMED', 'PENDING', 'success'],
    ['COMPLETED', 'COMPLETED', 'success'],
    ['AWAITING_PAYMENT', 'COMPLETED', 'payment_received'],
    ['PENDING', 'COMPLETED', 'payment_received'],
    ['DEPOSIT_PAID', 'COMPLETED', 'deposit_paid'],
    ['EXPIRED', 'COMPLETED', 'expired_paid'],
    ['EXPIRED', 'REFUNDED', 'expired_paid'],
    ['CANCELLED', 'COMPLETED', 'cancelled_paid'],
    ['NO_SHOW', 'COMPLETED', 'no_show'],
    ['NO_SHOW', 'NONE', 'no_show'],
    ['CANCEL_REQUESTED', 'COMPLETED', 'booking_waiting'],
    ['PENDING_GROUP_FILL', 'COMPLETED', 'booking_waiting'],
    ['PENDING', 'PENDING', 'poll'],
    ['EXPIRED', 'PENDING_VERIFICATION', 'poll'],
    ['CANCELLED', 'PENDING', 'poll'],
    ['NO_SHOW', 'PENDING', 'poll'],
    ['CANCELLED', 'FAILED', 'failed'],
  ])('resolves %s and %s to %s', (status, paymentStatus, phase) => {
    expect(resolveConfirmPhase({ status, paymentStatus })).toBe(phase);
  });
});
