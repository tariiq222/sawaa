import { describe, it, expect } from 'vitest';
import { resolveConfirmPhase, shouldReconcile, type ConfirmStatusPhase } from './reconcile-policy';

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
  // Independent expectations for the public poll and the authenticated reconcile response.
  // Keep the two in-flight states separate from an absent or failed payment.
  const payments = [
    'NONE', 'PENDING', 'PENDING_VERIFICATION', 'FAILED', 'COMPLETED', 'PARTIALLY_REFUNDED', 'REFUNDED',
  ] as const;
  type Row = readonly ConfirmStatusPhase[] & { length: typeof payments.length };

  const waiting = ['poll', 'poll', 'poll', 'failed', 'payment_received', 'payment_received', 'payment_received'] as const;
  const review = ['poll', 'poll', 'poll', 'failed', 'booking_waiting', 'booking_waiting', 'booking_waiting'] as const;
  const results = {
    PENDING: waiting,
    AWAITING_PAYMENT: waiting,
    CANCEL_REQUESTED: review,
    PENDING_GROUP_FILL: review,
    CONFIRMED: ['success', 'success', 'success', 'success', 'success', 'success', 'success'],
    COMPLETED: ['success', 'success', 'success', 'success', 'success', 'success', 'success'],
    DEPOSIT_PAID: ['deposit_paid', 'deposit_paid', 'deposit_paid', 'deposit_paid', 'deposit_paid', 'deposit_paid', 'deposit_paid'],
    EXPIRED: ['failed', 'poll', 'poll', 'failed', 'expired_paid', 'expired_paid', 'expired_paid'],
    CANCELLED: ['failed', 'poll', 'poll', 'failed', 'cancelled_paid', 'cancelled_paid', 'cancelled_paid'],
    NO_SHOW: ['no_show', 'poll', 'poll', 'no_show', 'no_show', 'no_show', 'no_show'],
  } as const satisfies Record<string, Row>;

  for (const [status, expected] of Object.entries(results)) {
    it.each(payments.map((paymentStatus, i) => ({ paymentStatus, phase: expected[i] })))(
      status + ' with $paymentStatus resolves to $phase',
      ({ paymentStatus, phase }) => {
        expect(resolveConfirmPhase({ status, paymentStatus })).toBe(phase);
      },
    );
  }
});
