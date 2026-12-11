/** 1-based poll attempts (after a pending-looking status read) that trigger an on-demand reconcile. */
export const RECONCILE_ATTEMPTS: readonly number[] = [3, 8];

/** Hard cap on reconcile calls per page visit (per booking). */
export const MAX_RECONCILE_CALLS = RECONCILE_ATTEMPTS.length;

export interface BookingStatusLike {
  status: string;
  paymentStatus: string;
}

/**
 * Whether the confirm page should ask the backend to reconcile with the gateway.
 * Only for a pending-looking poll on a scheduled attempt, within the call cap.
 */
export function shouldReconcile(attempt: number, pending: boolean, callsSoFar = 0): boolean {
  return pending && callsSoFar < MAX_RECONCILE_CALLS && RECONCILE_ATTEMPTS.includes(attempt);
}

const CLOSED_BOOKING_PHASES = {
  EXPIRED: 'expired_paid',
  CANCELLED: 'cancelled_paid',
  NO_SHOW: 'no_show',
} as const;

export type ConfirmStatusPhase =
  | 'success' | 'deposit_paid' | 'failed' | 'poll' | 'payment_received'
  | 'expired_paid' | 'cancelled_paid' | 'no_show' | 'booking_waiting';

/** Shared rules for the public status poll and the authenticated reconcile response. */
export function resolveConfirmPhase(data: BookingStatusLike): ConfirmStatusPhase {
  const { status, paymentStatus } = data;
  if (status === 'DEPOSIT_PAID') return 'deposit_paid';
  if (status === 'CONFIRMED' || status === 'COMPLETED') return 'success';

  const paid = paymentStatus === 'COMPLETED' || paymentStatus === 'PARTIALLY_REFUNDED' || paymentStatus === 'REFUNDED';
  if (status === 'EXPIRED' || status === 'CANCELLED' || status === 'NO_SHOW') {
    if (paymentStatus === 'PENDING' || paymentStatus === 'PENDING_VERIFICATION') return 'poll';
    if (paid || status === 'NO_SHOW') return CLOSED_BOOKING_PHASES[status];
    return 'failed';
  }

  if (paymentStatus === 'FAILED') return 'failed';
  if (!paid) return 'poll';
  if (status === 'CANCEL_REQUESTED' || status === 'PENDING_GROUP_FILL') return 'booking_waiting';
  return 'payment_received';
}
