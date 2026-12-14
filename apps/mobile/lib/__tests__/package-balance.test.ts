import { matchingPackageCredits, summarizePackageBalance } from '../package-balance';
import { creditPurchase, visitTarget } from '@/test-utils/package-credit';
import type { ClientPackagePurchase } from '@sawaa/shared/types';

const purchase = (status: string, credits: Array<[number, number]>) =>
  ({ status, credits: credits.map(([totalQuantity, remaining]) => ({ totalQuantity, remaining })) }) as unknown as ClientPackagePurchase;

describe('summarizePackageBalance', () => {
  it('sums remaining and total sessions across active purchases only', () => {
    expect(summarizePackageBalance([
      purchase('ACTIVE', [[6, 4], [2, 2]]),
      purchase('COMPLETED', [[5, 0]]),
      purchase('REFUNDED', [[3, 3]]),
    ])).toEqual({ remaining: 6, total: 8 });
  });

  it('returns null when there is no active package', () => {
    expect(summarizePackageBalance(undefined)).toBeNull();
    expect(summarizePackageBalance([purchase('PENDING', [[4, 4]])])).toBeNull();
  });
});

describe('offer credit only for the selected session', () => {
  it('retains every eligible purchase and excludes spent, disabled, locked and inactive credits', () => {
    const first = creditPurchase();
    const other = creditPurchase({ id: 'second' }, { id: 'p2' });
    expect(matchingPackageCredits([
      first, creditPurchase({ remaining: 0 }), creditPurchase({ serviceIsBookable: false }),
      creditPurchase({ availability: { bookable: false, reason: 'sequence' } }),
      creditPurchase({}, { status: 'REFUNDED' }), other,
    ], visitTarget).map(({ credit }) => credit.id)).toEqual(['credit', 'second']);
  });

  it.each([
    { employeeId: 'other' }, { serviceId: 'other' }, { durationOptionId: 'other' },
    { deliveryTypeSnapshot: 'IN_PERSON' as const }, { durationMinsSnapshot: 60 },
    { durationMinsSnapshot: null }, { deliveryTypeSnapshot: null },
  ])('rejects grouped credit mismatch %j even with unrestricted rules', fields => {
    const purchase = creditPurchase({ ...fields, constraints: [{ dimension: 'SERVICE', mode: 'ANY', targetIds: [] }] });
    expect(matchingPackageCredits([purchase], visitTarget)).toEqual([]);
  });

  it('honors inclusive and exclusive legacy rules and falls back to the original triple only without rules', () => {
    const legacy = { modelVersion: 'LEGACY' as const };
    const flexible = creditPurchase({
      employeeId: 'other',
      constraints: [
        { dimension: 'SERVICE', mode: 'INCLUDE', targetIds: ['service'] },
        { dimension: 'PRACTITIONER', mode: 'ANY', targetIds: [] },
        { dimension: 'DURATION', mode: 'INCLUDE', targetIds: ['duration'] },
        { dimension: 'DELIVERY_TYPE', mode: 'EXCLUDE', targetIds: ['IN_PERSON'] },
      ],
    }, legacy);
    expect(matchingPackageCredits([flexible], visitTarget)).toHaveLength(1);
    expect(matchingPackageCredits([flexible], { ...visitTarget, deliveryType: 'IN_PERSON' })).toEqual([]);
    expect(matchingPackageCredits([flexible], { ...visitTarget, serviceId: 'unrelated' })).toEqual([]);
    expect(matchingPackageCredits([creditPurchase({ employeeId: 'other' }, legacy)], visitTarget)).toEqual([]);
    expect(matchingPackageCredits([creditPurchase({}, legacy)], visitTarget)).toHaveLength(1);
  });
});

it('uses the quoted target for rule-based legacy credits without a pinned offering, never for locked sessions', () => {
  const flex = creditPurchase({
    serviceId: null, employeeId: null, durationOptionId: null, durationMinsSnapshot: null, deliveryTypeSnapshot: null,
    serviceIsBookable: false, availability: { bookable: false, reason: 'OFFERING_UNAVAILABLE' },
    constraints: [{ dimension: 'SERVICE', mode: 'INCLUDE', targetIds: ['service'] },
      { dimension: 'PRACTITIONER', mode: 'ANY', targetIds: [] }],
  }, { modelVersion: 'LEGACY' });
  expect(matchingPackageCredits([flex], visitTarget)).toHaveLength(1);
  expect(matchingPackageCredits([flex], { ...visitTarget, serviceId: 'other' })).toEqual([]);
  flex.credits[0].availability = { bookable: false, reason: 'RESERVED' };
  expect(matchingPackageCredits([flex], visitTarget)).toEqual([]);
});
