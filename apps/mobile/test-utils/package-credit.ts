import type { ClientPackageCredit, ClientPackagePurchase } from '@sawaa/shared/types';

export const visitTarget = {
  serviceId: 'service', employeeId: 'person', durationOptionId: 'duration',
  durationMins: 45, deliveryType: 'ONLINE' as const,
};

export function creditPurchase(credit: Partial<ClientPackageCredit> = {},
  overrides: Partial<ClientPackagePurchase> = {}): ClientPackagePurchase {
  return {
    id: 'purchase', packageId: 'package', packageNameAr: 'باقة الأسرة', packageNameEn: 'Family package',
    modelVersion: 'GROUPED_V2', status: 'ACTIVE', subtotalSnapshot: 30000, discountSnapshot: 0,
    amountPaid: 30000, refundAmount: 0, paidAt: '2026-12-01', refundedAt: null, createdAt: '2026-12-01',
    credits: [{
      id: 'credit', serviceId: 'service', employeeId: 'person', durationOptionId: 'duration',
      serviceNameAr: 'جلسة', serviceNameEn: 'Session', employeeNameAr: 'مختص', employeeNameEn: 'Practitioner',
      durationLabelAr: '٤٥ دقيقة', durationLabelEn: '45 minutes', durationMins: 45,
      durationMinsSnapshot: 45, deliveryTypeSnapshot: 'ONLINE', serviceIsBookable: true,
      remaining: 2, totalQuantity: 3, usedQuantity: 0, reservedQuantity: 1, unitPriceSnapshot: 10000,
      constraints: [], availability: { bookable: true, reason: null }, ...credit,
    }],
    ...overrides,
  };
}
