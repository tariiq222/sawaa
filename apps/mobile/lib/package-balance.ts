import { isCreditBookable } from './package-utils';
import type { ClientPackagePurchase } from '@sawaa/shared/types';

/** Sessions left across the client's active packages. Null when there is nothing to show. */
export function summarizePackageBalance(
  purchases: ClientPackagePurchase[] | undefined,
): { remaining: number; total: number } | null {
  let remaining = 0;
  let total = 0;
  for (const purchase of purchases ?? []) {
    if (purchase.status !== 'ACTIVE') continue;
    for (const credit of purchase.credits) {
      total += credit.totalQuantity ?? 0;
      remaining += credit.remaining ?? 0;
    }
  }
  return total > 0 ? { remaining, total } : null;
}

type Credit = ClientPackagePurchase['credits'][number];
export interface CreditBookingTarget {
  serviceId: string;
  employeeId: string;
  durationOptionId: string;
  durationMins: number;
  deliveryType: 'IN_PERSON' | 'ONLINE';
}

function acceptsTarget(credit: Credit, target: CreditBookingTarget) {
  // Match the server's effectiveConstraints fallback for pre-snapshot credits.
  if (!credit.constraints?.length) {
    return (!credit.serviceId || credit.serviceId === target.serviceId)
      && (!credit.employeeId || credit.employeeId === target.employeeId)
      && (!credit.durationOptionId || credit.durationOptionId === target.durationOptionId);
  }
  const fields = new Map([
    ['SERVICE', target.serviceId], ['PRACTITIONER', target.employeeId],
    ['DURATION', target.durationOptionId], ['DELIVERY_TYPE', target.deliveryType],
  ]);
  return credit.constraints.every(({ dimension, mode, targetIds }) => {
    const value = fields.get(dimension);
    if (!value) return false;
    if (mode === 'ANY') return true;
    if (!Array.isArray(targetIds)) return false;
    return mode === 'INCLUDE' ? targetIds.includes(value) : mode === 'EXCLUDE' && !targetIds.includes(value);
  });
}

export function matchingPackageCredits(purchases: ClientPackagePurchase[] | undefined, target: CreditBookingTarget) {
  if (!target.serviceId || !target.employeeId || !target.durationOptionId ||
    !Number.isSafeInteger(target.durationMins) || target.durationMins <= 0) return [];
  return (purchases ?? []).flatMap(purchase => {
    if (purchase.status !== 'ACTIVE') return [];
    return purchase.credits.filter(credit => {
      if (!credit.id || !Number.isSafeInteger(credit.remaining) || credit.remaining <= 0) return false;
      // The purchase list checks only the original service/employee link. A flexible
      // legacy credit can instead use the quoted target permitted by its constraints.
      const flexible = purchase.modelVersion === 'LEGACY' && credit.constraints?.length > 0
        && credit.serviceIsBookable === false && credit.availability?.reason === 'OFFERING_UNAVAILABLE'
        && (credit.serviceId !== target.serviceId || credit.employeeId !== target.employeeId);
      if (!flexible && !isCreditBookable(credit)) return false;
      // The grouped endpoint derives its own target from the frozen purchase.
      if (purchase.modelVersion === 'GROUPED_V2') {
        if (credit.serviceId !== target.serviceId || credit.employeeId !== target.employeeId ||
            credit.durationOptionId !== target.durationOptionId || credit.durationMinsSnapshot !== target.durationMins ||
            credit.deliveryTypeSnapshot !== target.deliveryType) return false;
      } else if (purchase.modelVersion !== 'LEGACY') return false;
      return acceptsTarget(credit, target);
    }).map(credit => ({ purchase, credit }));
  });
}
