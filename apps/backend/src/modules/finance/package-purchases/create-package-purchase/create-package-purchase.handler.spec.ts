import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import {
  DiscountType,
  PackageConstraintDimension,
  PackageConstraintMode,
  PackagePurchaseStatus,
  PaymentMethod,
  Prisma,
} from '@prisma/client';
import { DEFAULT_ORG_ID } from '../../../../common/constants';
import { stableEventId } from '../../../../common/events';
import { ComputePackagePriceService } from '../../../org-experience/compute-package-price.service';
import {
  CreatePackagePurchaseHandler,
  packagePurchaseRequestFingerprint,
} from './create-package-purchase.handler';

// ─── Shared fakes ────────────────────────────────────────────────────────────

const PACKAGE_ID = '00000000-0000-4000-a000-000000000001';
const CLIENT_ID = '00000000-0000-4000-a000-000000000002';
const BRANCH_ID = '00000000-0000-4000-a000-000000000003';
const EMPLOYEE_ID = '00000000-0000-4000-a000-000000000004';
const SERVICE_ID = '00000000-0000-4000-a000-000000000005';
const DURATION_OPTION_ID = '00000000-0000-4000-a000-000000000006';
const PURCHASE_ID = '00000000-0000-4000-a000-000000000010';
const INVOICE_ID = '00000000-0000-4000-a000-000000000011';
const PAYMENT_ID = '00000000-0000-4000-a000-000000000012';
const PAYMENT_EVENT_ID = stableEventId(
  `finance:payment:${PAYMENT_ID}:finance.payment.completed`,
);

const ITEM = {
  id: 'item-1',
  packageId: PACKAGE_ID,
  serviceId: SERVICE_ID,
  employeeId: EMPLOYEE_ID,
  durationOptionId: DURATION_OPTION_ID,
  paidQuantity: 4,
  freeQuantity: 1,
  sortOrder: 0,
  constraints: [] as unknown[],
};

const SUBTOTAL_HALALAS = 40_000; // 4 paid × 10_000
const DISCOUNT_HALALAS = 4_000; // 10% of subtotal
const FINAL_PRICE_HALALAS = 36_000;

const PACKAGE_ROW = {
  id: PACKAGE_ID,
  nameAr: 'باقة العائلة',
  nameEn: 'Family Pack',
  discountType: DiscountType.PERCENTAGE,
  discountValue: new Prisma.Decimal(10),
  isActive: true,
  archivedAt: null,
  items: [ITEM],
};

/**
 * Build a per-test Prisma stub. Each method the handler may call is a
 * jest.fn() so individual tests can script query responses. The transaction
 * wrapper hands its callback a `tx` proxy whose methods mirror the same
 * shape as the Prisma top-level — we pass `tx` through and mock `tx` too.
 */
function buildPrisma() {
  const sessionPackage = { findFirst: jest.fn() };
  const client = { findFirst: jest.fn() };
  const packagePurchase = { findUnique: jest.fn().mockResolvedValue(null) };
  const packageCredit = { findMany: jest.fn().mockResolvedValue([]) };
  const invoice = { findUnique: jest.fn() };
  const payment = { findFirst: jest.fn() };
  const tx = {
    organizationSettings: { findFirst: jest.fn().mockResolvedValue({ vatRate: 0 }) },
    sessionPackage: { findFirst: jest.fn() },
    client: { findFirst: jest.fn() },
    packagePurchase: {
      create: jest.fn().mockResolvedValue({ id: PURCHASE_ID }),
      findFirst: jest.fn().mockResolvedValue(null), // duplicate-check; null by default → not duplicate
    },
    packageCredit: { create: jest.fn().mockResolvedValue({}) },
    invoice: {
      findUnique: jest.fn().mockResolvedValue(null), // no existing invoice by default
      create: jest.fn(),
    },
    outboxEvent: { create: jest.fn().mockResolvedValue({ id: PAYMENT_EVENT_ID }) },
  };
  return {
    sessionPackage,
    client,
    packagePurchase,
    packageCredit,
    invoice,
    payment,
    _tx: tx,
  };
}

function buildProcessPayment() {
  return {
    execute: jest.fn().mockImplementation(async (cmd: { transaction: { outboxEvent: { create: jest.Mock } } }) => {
      await cmd.transaction.outboxEvent.create({
        data: {
          id: PAYMENT_EVENT_ID,
          aggregateId: INVOICE_ID,
          eventType: 'finance.payment.completed',
          status: 'PENDING_V2',
          deliveryLane: 'PENDING_V2',
          payload: {
            eventId: PAYMENT_EVENT_ID,
            correlationId: 'correlation-1',
            source: 'finance',
            version: 1,
            occurredAt: new Date('2026-08-31T00:00:00.000Z'),
            payload: {
              paymentId: PAYMENT_ID,
              invoiceId: INVOICE_ID,
              packagePurchaseId: PURCHASE_ID,
            },
          },
        },
      });
      return { id: PAYMENT_ID, invoiceId: INVOICE_ID };
    }),
    publishDeferredEvents: jest.fn().mockResolvedValue(undefined),
  };
}

function buildEventBus() {
  return {
    publish: jest.fn().mockResolvedValue(undefined),
    publishOptional: jest.fn().mockResolvedValue(undefined),
  };
}

/**
 * Build a ComputePackagePriceService fake that returns the canonical frozen
 * price (4 sessions × 10_000 halalas − 10% = 36_000 halalas). Tests that need
 * a different price can override per call.
 */
function buildPricingService(overrides: Partial<{ subtotal: number; discountAmount: number; finalPrice: number; itemUnitPrices: { durationOptionId: string; unitPrice: number }[] }> = {}) {
  const result = {
    subtotal: SUBTOTAL_HALALAS,
    discountAmount: DISCOUNT_HALALAS,
    finalPrice: FINAL_PRICE_HALALAS,
    itemUnitPrices: [
      { durationOptionId: DURATION_OPTION_ID, unitPrice: SUBTOTAL_HALALAS / ITEM.paidQuantity },
    ],
    ...overrides,
  };
  return {
    compute: jest.fn().mockResolvedValue(result),
    // Some tests reach into the static helper for the discount math.
    applyDiscount: ComputePackagePriceService.applyDiscount,
  };
}

/**
 * Configure the happy-path prisma responses. Override individual mocks to
 * drive a specific failure path.
 */
function mockHappyPath(prisma: ReturnType<typeof buildPrisma>) {
  prisma.sessionPackage.findFirst.mockResolvedValue(PACKAGE_ROW);
  prisma.client.findFirst.mockResolvedValue({ id: CLIENT_ID });
  prisma._tx.invoice.create.mockResolvedValue({ id: INVOICE_ID });
}

function buildHandler(
  prisma: ReturnType<typeof buildPrisma>,
  pricing = buildPricingService(),
  rlsTransaction = { withTransaction: jest.fn((fn: (t: typeof prisma._tx) => Promise<unknown>) => fn(prisma._tx)) },
) {
  const tx = prisma._tx;
  const processPayment = buildProcessPayment();
  const eventBus = buildEventBus();
  const handler = new CreatePackagePurchaseHandler(
    prisma as never,
    rlsTransaction as never,
    pricing as never,
    processPayment as never,
    eventBus as never,
  );
  return { handler, tx, processPayment, eventBus, pricing };
}

describe('CreatePackagePurchaseHandler', () => {
  let prisma: ReturnType<typeof buildPrisma>;

  beforeEach(() => {
    prisma = buildPrisma();
  });

  afterEach(() => jest.clearAllMocks());

  const validDto = () => ({
    idempotencyKey: '00000000-0000-4000-a000-000000000099',
    packageId: PACKAGE_ID,
    clientId: CLIENT_ID,
    branchId: BRANCH_ID,
    employeeId: EMPLOYEE_ID,
    method: PaymentMethod.CASH,
    notes: 'Walk-in sale',
  });

  it('is defined', () => {
    const { handler } = buildHandler(prisma);
    expect(handler).toBeDefined();
  });

  describe('happy path — price freeze + atomic creation', () => {
    it('freezes the price via ComputePackagePriceService (subtotal/discount/finalPrice)', async () => {
      mockHappyPath(prisma);
      const { handler, tx } = buildHandler(prisma);

      const result = await handler.execute(validDto());

      // PackagePurchase snapshot fields match the frozen price:
      expect(tx.packagePurchase.create).toHaveBeenCalledTimes(1);
      const purchaseData = tx.packagePurchase.create.mock.calls[0][0].data;
      expect(Number(purchaseData.subtotalSnapshot)).toBe(SUBTOTAL_HALALAS);
      expect(Number(purchaseData.discountSnapshot)).toBe(DISCOUNT_HALALAS);
      expect(Number(purchaseData.amountPaid)).toBe(FINAL_PRICE_HALALAS);
      expect(purchaseData.status).toBe(PackagePurchaseStatus.ACTIVE);
      expect(purchaseData.paidAt).toBeInstanceOf(Date);
      // The package purchase references the right package + client + branch.
      expect(purchaseData.packageId).toBe(PACKAGE_ID);
      expect(purchaseData.clientId).toBe(CLIENT_ID);
      expect(purchaseData.branchId).toBe(BRANCH_ID);
      expect(purchaseData.idempotencyKey).toBe('00000000-0000-4000-a000-000000000099');
      expect(purchaseData.requestFingerprint).toMatch(/^[0-9a-f]{64}$/);
      // The handler must NOT re-create the package — package is a definition, not a per-purchase row.
      // tx.sessionPackage only exposes findFirst; the handler has no way to call create on it.
      expect((tx.sessionPackage as unknown as { create?: unknown }).create).toBeUndefined();
      // Should return the purchase plus its credits.
      expect(result.purchase).toBeDefined();
      expect(result.credits).toBeDefined();
      expect(result.credits).toHaveLength(1);
    });

    it('creates one PackageCredit per SessionPackageItem with totalQuantity = paid + free', async () => {
      mockHappyPath(prisma);
      const { handler, tx } = buildHandler(prisma);

      await handler.execute(validDto());

      // Per-item create (not createMany) so each credit can carry its own
      // nested constraints.create payload.
      expect(tx.packageCredit.create).toHaveBeenCalledTimes(1);
      const creditData = tx.packageCredit.create.mock.calls[0][0].data;
      expect(creditData).toEqual(
        expect.objectContaining({
          serviceId: SERVICE_ID,
          employeeId: EMPLOYEE_ID,
          durationOptionId: DURATION_OPTION_ID,
          totalQuantity: ITEM.paidQuantity + ITEM.freeQuantity, // 4 + 1 = 5
          usedQuantity: 0,
        }),
      );
      // unitPriceSnapshot is the per-item unit price (not the subtotal).
      // We don't assert the exact number here because ComputePackagePriceService
      // resolves it internally — but it MUST be set and equal to one session
      // price (subtotal / paidQuantity).
      expect(Number(creditData.unitPriceSnapshot)).toBe(SUBTOTAL_HALALAS / ITEM.paidQuantity);
      // purchaseId on every credit must match the created purchase — verified via return value below.
    });

    it("stores the item's net paid value (after its discount) on the credit", async () => {
      mockHappyPath(prisma);
      const { handler, tx, pricing } = buildHandler(prisma);
      pricing.compute.mockResolvedValue({
        subtotal: SUBTOTAL_HALALAS,
        discountAmount: DISCOUNT_HALALAS,
        finalPrice: FINAL_PRICE_HALALAS,
        itemUnitPrices: [{ durationOptionId: DURATION_OPTION_ID, unitPrice: SUBTOTAL_HALALAS / ITEM.paidQuantity }],
        lines: [{ net: FINAL_PRICE_HALALAS }],
      });

      await handler.execute(validDto());

      const creditData = tx.packageCredit.create.mock.calls[0][0].data;
      expect(Number(creditData.netValue)).toBe(FINAL_PRICE_HALALAS);
    });

    it('synthesizes INCLUDE constraints from the item triple when the item has no explicit constraints', async () => {
      mockHappyPath(prisma);
      const { handler, tx } = buildHandler(prisma);

      await handler.execute(validDto());

      const creditData = tx.packageCredit.create.mock.calls[0][0].data;
      expect(creditData.constraints.create).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            dimension: PackageConstraintDimension.SERVICE,
            mode: PackageConstraintMode.INCLUDE,
            targets: { create: [{ targetId: SERVICE_ID }] },
          }),
          expect.objectContaining({
            dimension: PackageConstraintDimension.PRACTITIONER,
            mode: PackageConstraintMode.INCLUDE,
            targets: { create: [{ targetId: EMPLOYEE_ID }] },
          }),
          expect.objectContaining({
            dimension: PackageConstraintDimension.DURATION,
            mode: PackageConstraintMode.INCLUDE,
            targets: { create: [{ targetId: DURATION_OPTION_ID }] },
          }),
        ]),
      );
    });

    it('snapshots explicit item constraints verbatim onto the created credit instead of synthesizing from the triple', async () => {
      const itemWithExplicitConstraints = {
        ...ITEM,
        constraints: [
          {
            dimension: PackageConstraintDimension.PRACTITIONER,
            mode: PackageConstraintMode.ANY,
            targets: [],
          },
        ],
      };
      prisma.sessionPackage.findFirst.mockResolvedValue({
        ...PACKAGE_ROW,
        items: [itemWithExplicitConstraints],
      });
      prisma.client.findFirst.mockResolvedValue({ id: CLIENT_ID });
      prisma._tx.invoice.create.mockResolvedValue({ id: INVOICE_ID });
      const { handler, tx } = buildHandler(prisma);

      await handler.execute(validDto());

      expect(tx.packageCredit.create).toHaveBeenCalledTimes(1);
      const creditData = tx.packageCredit.create.mock.calls[0][0].data;
      // Explicit constraints are copied verbatim — no SERVICE/DURATION
      // synthesis happens when the item already declares its own rules.
      expect(creditData.constraints.create).toEqual([
        {
          dimension: PackageConstraintDimension.PRACTITIONER,
          mode: PackageConstraintMode.ANY,
          targets: { create: [] },
        },
      ]);
    });

    it('issues ONE invoice with subtotal=fullSubtotal, discount=fullDiscount, vat=0, total=finalPrice, linked via packagePurchaseId', async () => {
      mockHappyPath(prisma);
      const { handler, tx } = buildHandler(prisma);

      const result = await handler.execute(validDto());

      expect(tx.invoice.create).toHaveBeenCalledTimes(1);
      const invoiceData = tx.invoice.create.mock.calls[0][0].data;
      expect(Number(invoiceData.subtotal)).toBe(SUBTOTAL_HALALAS);
      expect(Number(invoiceData.discountAmt)).toBe(DISCOUNT_HALALAS);
      expect(Number(invoiceData.vatRate)).toBe(0); // center is NOT VAT-registered (CLAUDE.md)
      expect(Number(invoiceData.vatAmt)).toBe(0);
      expect(Number(invoiceData.total)).toBe(FINAL_PRICE_HALALAS);
      expect(invoiceData.packagePurchaseId).toBe(result.purchase.id);
      expect(invoiceData.bookingId ?? null).toBeNull(); // XOR: invoice belongs to package, not booking.
      expect(invoiceData.clientId).toBe(CLIENT_ID);
      expect(invoiceData.branchId).toBe(BRANCH_ID);
      expect(invoiceData.employeeId).toBe(EMPLOYEE_ID);
      expect(invoiceData.status).toBe('DRAFT');
      expect(invoiceData.issuedAt ?? null).toBeNull();
    });

    it('adds VAT on top when the setting is 15%: gross invoice and collected payment, net amountPaid', async () => {
      mockHappyPath(prisma);
      const { handler, tx, processPayment, eventBus } = buildHandler(prisma);
      tx.organizationSettings.findFirst.mockResolvedValue({ vatRate: '0.15' });

      await handler.execute(validDto());

      const gross = FINAL_PRICE_HALALAS + Math.round(FINAL_PRICE_HALALAS * 0.15);
      const invoiceData = tx.invoice.create.mock.calls[0][0].data;
      expect(Number(invoiceData.vatRate)).toBe(0.15);
      expect(Number(invoiceData.vatAmt)).toBe(gross - FINAL_PRICE_HALALAS);
      expect(Number(invoiceData.total)).toBe(gross);
      expect(Number(tx.packagePurchase.create.mock.calls[0][0].data.amountPaid)).toBe(FINAL_PRICE_HALALAS);
      expect(processPayment.execute.mock.calls[0][0].amount).toBe(gross);
      expect(eventBus.publishOptional).toHaveBeenCalledWith(
        'finance.invoice.created',
        expect.objectContaining({ payload: expect.objectContaining({ total: gross }) }),
      );
    });

    it('records the manual payment via ProcessPaymentHandler for the full finalPrice, making the invoice PAID', async () => {
      mockHappyPath(prisma);
      const { handler, processPayment } = buildHandler(prisma);

      await handler.execute(validDto());

      expect(processPayment.execute).toHaveBeenCalledTimes(1);
      const paymentCmd = processPayment.execute.mock.calls[0][0];
      expect(paymentCmd.invoiceId).toBe(INVOICE_ID);
      expect(paymentCmd.amount).toBe(FINAL_PRICE_HALALAS);
      expect(paymentCmd.method).toBe(PaymentMethod.CASH);
      expect(paymentCmd.transaction).toBe(prisma._tx);
      // ProcessPaymentHandler is what flips the invoice to PAID via the aggregate inside its transaction.
      // The package purchase handler must NOT update the invoice status itself.
    });

    it('stages the completed-payment event in the outbox inside the package sale transaction', async () => {
      mockHappyPath(prisma);
      const { handler, tx, processPayment } = buildHandler(prisma);

      await handler.execute(validDto());

      expect(tx.outboxEvent.create).toHaveBeenCalledTimes(1);
      expect(tx.outboxEvent.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          id: PAYMENT_EVENT_ID,
          aggregateId: INVOICE_ID,
          eventType: 'finance.payment.completed',
          status: 'PENDING_V2',
          deliveryLane: 'PENDING_V2',
          payload: expect.objectContaining({
            eventId: PAYMENT_EVENT_ID,
            payload: expect.objectContaining({
              paymentId: PAYMENT_ID,
              invoiceId: INVOICE_ID,
              packagePurchaseId: PURCHASE_ID,
            }),
          }),
        }),
      });
      expect(processPayment.publishDeferredEvents).not.toHaveBeenCalled();
    });

    it('fails the owner transaction when outbox staging fails, so no sale can commit without its event', async () => {
      mockHappyPath(prisma);
      prisma._tx.outboxEvent.create.mockRejectedValueOnce(new Error('outbox unavailable'));
      const { handler, eventBus } = buildHandler(prisma);

      await expect(handler.execute(validDto())).rejects.toThrow('outbox unavailable');

      expect(eventBus.publishOptional).not.toHaveBeenCalled();
    });

    it('does not stage a second event when the payment handler owns outbox staging', async () => {
      mockHappyPath(prisma);
      const { handler, processPayment, tx, eventBus } = buildHandler(prisma);
      processPayment.execute.mockResolvedValueOnce({
        id: PAYMENT_ID,
        invoiceId: INVOICE_ID,
        deferredEvents: [],
      });

      await expect(handler.execute(validDto())).resolves.toBeDefined();

      expect(tx.outboxEvent.create).not.toHaveBeenCalled();
      expect(eventBus.publishOptional).toHaveBeenCalledTimes(1);
      expect(eventBus.publishOptional).toHaveBeenCalledWith(
        'finance.invoice.created',
        expect.any(Object),
      );
    });

    it('keeps the durable event staged when optional post-commit publishing fails', async () => {
      mockHappyPath(prisma);
      const { handler, tx, eventBus } = buildHandler(prisma);
      eventBus.publishOptional.mockRejectedValueOnce(new Error('event bus unavailable'));

      await expect(handler.execute(validDto())).rejects.toThrow('event bus unavailable');

      expect(tx.outboxEvent.create).toHaveBeenCalledTimes(1);
      expect(tx.outboxEvent.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ id: PAYMENT_EVENT_ID }),
        }),
      );
    });

    it('passes an idempotencyKey derived from the purchase id so duplicate payment calls collapse', async () => {
      mockHappyPath(prisma);
      const { handler, processPayment } = buildHandler(prisma);

      await handler.execute(validDto());

      const paymentCmd = processPayment.execute.mock.calls[0][0];
      expect(paymentCmd.idempotencyKey).toBe(`pkg-purchase:${PURCHASE_ID}`);
    });

    it('publishes finance.invoice.created as an optional event after the transaction commits', async () => {
      mockHappyPath(prisma);
      const { handler, eventBus } = buildHandler(prisma);

      await handler.execute(validDto());

      expect(eventBus.publishOptional).toHaveBeenCalledWith(
        'finance.invoice.created',
        expect.objectContaining({
          payload: expect.objectContaining({
            invoiceId: INVOICE_ID,
            packagePurchaseId: PURCHASE_ID,
            clientId: CLIENT_ID,
            total: FINAL_PRICE_HALALAS,
          }),
        }),
      );
      expect(eventBus.publish).not.toHaveBeenCalled();
    });

    it('returns the purchase with credits carrying the unitPriceSnapshot and totalQuantity', async () => {
      mockHappyPath(prisma);
      const { handler, tx } = buildHandler(prisma);

      const result = await handler.execute(validDto());

      expect(result.purchase.id).toBe(PURCHASE_ID);
      expect(result.invoiceId).toBe(INVOICE_ID);
      expect(result.paymentId).toBe(PAYMENT_ID);
      expect(result.credits).toEqual([
        expect.objectContaining({
          serviceId: SERVICE_ID,
          employeeId: EMPLOYEE_ID,
          durationOptionId: DURATION_OPTION_ID,
          totalQuantity: ITEM.paidQuantity + ITEM.freeQuantity,
          usedQuantity: 0,
        }),
      ]);
    });
  });

  describe('expected gross price assertion', () => {
    it('accepts the VAT-inclusive authoritative gross and keeps financial amounts server-owned', async () => {
      mockHappyPath(prisma);
      const { handler, tx, processPayment } = buildHandler(prisma);
      tx.organizationSettings.findFirst.mockResolvedValue({ vatRate: '0.15' });

      await handler.execute(Object.assign(validDto(), { expectedTotalHalalas: 41_400 }));

      expect(Number(tx.invoice.create.mock.calls[0][0].data.total)).toBe(41_400);
      expect(Number(tx.packagePurchase.create.mock.calls[0][0].data.amountPaid)).toBe(36_000);
      expect(processPayment.execute.mock.calls[0][0].amount).toBe(41_400);
    });

    it.each([0, 35_999, 36_000, 41_401])('refuses stale expected gross %s before every financial write or event', async (expectedTotalHalalas) => {
      mockHappyPath(prisma);
      const { handler, tx, processPayment, eventBus } = buildHandler(prisma);
      tx.organizationSettings.findFirst.mockResolvedValue({ vatRate: '0.15' });

      await expect(handler.execute(Object.assign(validDto(), { expectedTotalHalalas }))).rejects.toMatchObject({
        status: 409,
        response: expect.objectContaining({ code: 'PACKAGE_PRICE_CHANGED' }),
      });

      expect(tx.packagePurchase.create).not.toHaveBeenCalled();
      expect(tx.packageCredit.create).not.toHaveBeenCalled();
      expect(tx.invoice.create).not.toHaveBeenCalled();
      expect(processPayment.execute).not.toHaveBeenCalled();
      expect(tx.outboxEvent.create).not.toHaveBeenCalled();
      expect(eventBus.publishOptional).not.toHaveBeenCalled();
    });

    it('replays a successful asserted sale even if the catalog price later changes', async () => {
      const dto = Object.assign(validDto(), { expectedTotalHalalas: 36_000 });
      mockHappyPath(prisma);
      const { handler, tx, pricing, processPayment } = buildHandler(prisma);
      await handler.execute(dto);
      prisma.packagePurchase.findUnique.mockResolvedValue({
        id: PURCHASE_ID,
        requestFingerprint: tx.packagePurchase.create.mock.calls[0][0].data.requestFingerprint,
      });
      prisma.invoice.findUnique.mockResolvedValue({ id: INVOICE_ID, total: new Prisma.Decimal(36_000) });
      prisma.payment.findFirst.mockResolvedValue({ id: PAYMENT_ID });
      pricing.compute.mockResolvedValue({ finalPrice: 99_000 });

      await expect(handler.execute(dto)).resolves.toMatchObject({ invoiceId: INVOICE_ID, paymentId: PAYMENT_ID });
      expect(pricing.compute).toHaveBeenCalledTimes(1);
      expect(tx.packagePurchase.create).toHaveBeenCalledTimes(1);
      expect(processPayment.execute).toHaveBeenCalledTimes(1);
    });

    it('replays a matching concurrent winner when VAT changed after the initial key lookup', async () => {
      const dto = Object.assign(validDto(), { expectedTotalHalalas: 36_000 });
      mockHappyPath(prisma);
      prisma.packagePurchase.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: PURCHASE_ID, requestFingerprint: packagePurchaseRequestFingerprint(dto) });
      prisma.invoice.findUnique.mockResolvedValue({ id: INVOICE_ID, total: new Prisma.Decimal(36_000) });
      prisma.payment.findFirst.mockResolvedValue({ id: PAYMENT_ID });
      const { handler, tx, processPayment, eventBus } = buildHandler(prisma);
      tx.organizationSettings.findFirst.mockResolvedValue({ vatRate: '0.15' });

      await expect(handler.execute(dto)).resolves.toMatchObject({ invoiceId: INVOICE_ID, paymentId: PAYMENT_ID });

      expect(prisma.packagePurchase.findUnique).toHaveBeenCalledTimes(2);
      expect(tx.packagePurchase.create).not.toHaveBeenCalled();
      expect(tx.invoice.create).not.toHaveBeenCalled();
      expect(processPayment.execute).not.toHaveBeenCalled();
      expect(eventBus.publishOptional).not.toHaveBeenCalled();
    });

    it('reports key reuse instead of a stale price when a different concurrent winner is found', async () => {
      const dto = Object.assign(validDto(), { expectedTotalHalalas: 36_000 });
      mockHappyPath(prisma);
      prisma.packagePurchase.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: PURCHASE_ID, requestFingerprint: 'different-request' });
      const { handler, tx, processPayment } = buildHandler(prisma);
      tx.organizationSettings.findFirst.mockResolvedValue({ vatRate: '0.15' });

      await expect(handler.execute(dto)).rejects.toMatchObject({
        status: 409,
        response: {
          code: 'PACKAGE_PURCHASE_KEY_REUSED',
          message: 'Package purchase idempotency key was already used with a different request',
        },
      });
      expect(tx.packagePurchase.create).not.toHaveBeenCalled();
      expect(processPayment.execute).not.toHaveBeenCalled();
    });

    it('preserves the stale price conflict if the second key lookup still has no winner', async () => {
      mockHappyPath(prisma);
      const { handler, tx } = buildHandler(prisma);
      tx.organizationSettings.findFirst.mockResolvedValue({ vatRate: '0.15' });

      await expect(handler.execute(Object.assign(validDto(), { expectedTotalHalalas: 36_000 }))).rejects.toMatchObject({
        status: 409,
        response: expect.objectContaining({ code: 'PACKAGE_PRICE_CHANGED' }),
      });
      expect(prisma.packagePurchase.findUnique).toHaveBeenCalledTimes(2);
      expect(tx.packagePurchase.create).not.toHaveBeenCalled();
    });

    it('does not reinterpret another transaction conflict as an idempotency race', async () => {
      mockHappyPath(prisma);
      const unrelatedConflict = new ConflictException({ code: 'OTHER_CONFLICT', message: 'Other conflict' });
      const transaction = { withTransaction: jest.fn().mockRejectedValue(unrelatedConflict) };
      const { handler } = buildHandler(prisma, buildPricingService(), transaction);

      await expect(handler.execute(validDto())).rejects.toBe(unrelatedConflict);
      expect(prisma.packagePurchase.findUnique).toHaveBeenCalledTimes(1);
    });

    it.each([undefined, 36_001])('rejects reuse of an asserted sale key with a different assertion %s', async (expectedTotalHalalas) => {
      mockHappyPath(prisma);
      const { handler, tx, processPayment } = buildHandler(prisma);
      await handler.execute(Object.assign(validDto(), { expectedTotalHalalas: 36_000 }));
      prisma.packagePurchase.findUnique.mockResolvedValue({
        id: PURCHASE_ID,
        requestFingerprint: tx.packagePurchase.create.mock.calls[0][0].data.requestFingerprint,
      });
      prisma.invoice.findUnique.mockResolvedValue({ id: INVOICE_ID });
      prisma.payment.findFirst.mockResolvedValue({ id: PAYMENT_ID });

      await expect(handler.execute(Object.assign(validDto(), { expectedTotalHalalas }))).rejects.toMatchObject({
        status: 409,
        response: expect.objectContaining({ code: 'PACKAGE_PURCHASE_KEY_REUSED' }),
      });
      expect(tx.packagePurchase.create).toHaveBeenCalledTimes(1);
      expect(processPayment.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('failure paths', () => {
    it('throws NotFoundException when the package does not exist', async () => {
      prisma.sessionPackage.findFirst.mockResolvedValue(null);
      const { handler } = buildHandler(prisma);

      await expect(handler.execute(validDto())).rejects.toThrow(NotFoundException);
    });

    it('throws NotFoundException when the package is archived (archivedAt != null)', async () => {
      prisma.sessionPackage.findFirst.mockResolvedValue({ ...PACKAGE_ROW, archivedAt: new Date() });
      const { handler } = buildHandler(prisma);

      await expect(handler.execute(validDto())).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException when the package is inactive (isActive=false)', async () => {
      prisma.sessionPackage.findFirst.mockResolvedValue({ ...PACKAGE_ROW, isActive: false });
      const { handler } = buildHandler(prisma);

      await expect(handler.execute(validDto())).rejects.toThrow(BadRequestException);
    });

    it('throws NotFoundException when the client does not exist', async () => {
      prisma.sessionPackage.findFirst.mockResolvedValue(PACKAGE_ROW);
      prisma.client.findFirst.mockResolvedValue(null);
      const { handler } = buildHandler(prisma);

      await expect(handler.execute(validDto())).rejects.toThrow(NotFoundException);
    });

    it('rejects ONLINE_CARD payments (manual-payment endpoint does not accept them — must go through Moyasar webhook)', async () => {
      mockHappyPath(prisma);
      const { handler } = buildHandler(prisma);

      await expect(
        handler.execute({ ...validDto(), method: PaymentMethod.ONLINE_CARD }),
      ).rejects.toThrow(/ONLINE_CARD/i);
    });

    it('rejects COUPON payments because coupons use the redemption flow', async () => {
      const { handler } = buildHandler(prisma);

      await expect(
        handler.execute({ ...validDto(), method: PaymentMethod.COUPON }),
      ).rejects.toThrow(/COUPON/i);
    });
  });

  describe('multiple ACTIVE purchases', () => {
    it('does NOT reject a duplicate active purchase of the same package for the same client (unlike old BundlePurchase)', async () => {
      mockHappyPath(prisma);
      // Simulate an existing ACTIVE purchase — handler must still proceed.
      prisma._tx.packagePurchase.findFirst.mockResolvedValue({ id: 'existing-purchase' });
      const { handler, tx, processPayment } = buildHandler(prisma);

      const result = await handler.execute(validDto());

      // Tx-level duplicate check still runs (audit / pre-check) but the handler
      // does NOT throw — the brief allows multiple ACTIVE purchases per client/package.
      expect(tx.packagePurchase.create).toHaveBeenCalled();
      expect(processPayment.execute).toHaveBeenCalled();
      expect(result.purchase.id).toBe(PURCHASE_ID);
    });

    it('accepts all dashboard manual methods (CASH, BANK_TRANSFER, MADA, TABBY) as a manual-payment source', async () => {
      for (const method of [PaymentMethod.CASH, PaymentMethod.BANK_TRANSFER, PaymentMethod.MADA, PaymentMethod.TABBY]) {
        prisma.sessionPackage.findFirst.mockResolvedValue(PACKAGE_ROW);
        prisma.client.findFirst.mockResolvedValue({ id: CLIENT_ID });
        prisma._tx.invoice.create.mockResolvedValue({ id: INVOICE_ID });
        const { handler, processPayment } = buildHandler(prisma);

        await handler.execute({ ...validDto(), method });

        expect(processPayment.execute).toHaveBeenCalledWith(
          expect.objectContaining({ method }),
        );
      }
    });
  });

  describe('sale request idempotency', () => {
    it('preserves the pre-assertion fingerprint for old requests and an explicitly undefined assertion', () => {
      const oldFingerprint = '85b27c8e31e9bdeb3f61d165c18077fa21f1055119f383fbb9231769f4d68f2a';
      expect(packagePurchaseRequestFingerprint(validDto())).toBe(oldFingerprint);
      expect(packagePurchaseRequestFingerprint(Object.assign(validDto(), { expectedTotalHalalas: undefined }))).toBe(oldFingerprint);
    });

    it('replays an existing sale for the same key and request without creating financial rows', async () => {
      const dto = validDto();
      prisma.packagePurchase.findUnique.mockResolvedValue({
        id: PURCHASE_ID,
        ...dto,
        requestFingerprint: packagePurchaseRequestFingerprint(dto),
      });
      prisma.invoice.findUnique.mockResolvedValue({ id: INVOICE_ID });
      prisma.payment.findFirst.mockResolvedValue({ id: PAYMENT_ID });
      prisma.packageCredit.findMany.mockResolvedValue([
        {
          serviceId: SERVICE_ID,
          employeeId: EMPLOYEE_ID,
          durationOptionId: DURATION_OPTION_ID,
          unitPriceSnapshot: new Prisma.Decimal(10_000),
          totalQuantity: 5,
          usedQuantity: 0,
        },
      ]);
      const { handler, tx, processPayment, eventBus } = buildHandler(prisma);

      const result = await handler.execute(dto);

      expect(result.invoiceId).toBe(INVOICE_ID);
      expect(result.paymentId).toBe(PAYMENT_ID);
      expect(tx.packagePurchase.create).not.toHaveBeenCalled();
      expect(processPayment.execute).not.toHaveBeenCalled();
      expect(eventBus.publishOptional).not.toHaveBeenCalled();
    });

    it('stages the durable payment event exactly once across a committed sale and its replay', async () => {
      const dto = validDto();
      mockHappyPath(prisma);
      const { handler, tx } = buildHandler(prisma);

      await handler.execute(dto);

      prisma.packagePurchase.findUnique.mockResolvedValue({
        id: PURCHASE_ID,
        ...dto,
        requestFingerprint: packagePurchaseRequestFingerprint(dto),
      });
      prisma.invoice.findUnique.mockResolvedValue({ id: INVOICE_ID });
      prisma.payment.findFirst.mockResolvedValue({ id: PAYMENT_ID });
      prisma.packageCredit.findMany.mockResolvedValue([]);

      await handler.execute(dto);

      expect(tx.outboxEvent.create).toHaveBeenCalledTimes(1);
      expect(tx.outboxEvent.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ id: PAYMENT_EVENT_ID }),
        }),
      );
    });

    it('rejects reuse of a sale key with a different request fingerprint', async () => {
      prisma.packagePurchase.findUnique.mockResolvedValue({
        id: PURCHASE_ID,
        requestFingerprint: 'different-fingerprint',
      });
      const { handler, tx } = buildHandler(prisma);

      await expect(handler.execute(validDto())).rejects.toMatchObject({
        status: 409,
        response: {
          code: 'PACKAGE_PURCHASE_KEY_REUSED',
          message: 'Package purchase idempotency key was already used with a different request',
        },
      });
      expect(tx.packagePurchase.create).not.toHaveBeenCalled();
    });

    it('recovers a concurrent unique-key race by replaying the committed winner', async () => {
      const dto = validDto();
      const winner = {
        id: PURCHASE_ID,
        ...dto,
        requestFingerprint: packagePurchaseRequestFingerprint(dto),
      };
      prisma.packagePurchase.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(winner);
      prisma.invoice.findUnique.mockResolvedValue({ id: INVOICE_ID });
      prisma.payment.findFirst.mockResolvedValue({ id: PAYMENT_ID });
      prisma.packageCredit.findMany.mockResolvedValue([]);
      mockHappyPath(prisma);
      const uniqueError = new Prisma.PrismaClientKnownRequestError('unique violation', {
        code: 'P2002',
        clientVersion: 'test',
      });
      const rlsTransaction = { withTransaction: jest.fn().mockRejectedValue(uniqueError) };
      const { handler } = buildHandler(prisma, buildPricingService(), rlsTransaction);

      await expect(handler.execute(dto)).resolves.toEqual(
        expect.objectContaining({ invoiceId: INVOICE_ID, paymentId: PAYMENT_ID }),
      );
      expect(prisma.packagePurchase.findUnique).toHaveBeenCalledTimes(2);
    });
  });
});
