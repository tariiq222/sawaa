import { INestApplication } from '@nestjs/common';
import { BookingStatus, type Booking, type Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../../src/infrastructure/database';
import { CheckInBookingHandler } from '../../../src/modules/bookings/check-in-booking/check-in-booking.handler';
import { CompleteBookingHandler } from '../../../src/modules/bookings/complete-booking/complete-booking.handler';
import { ExpireBookingHandler } from '../../../src/modules/bookings/expire-booking/expire-booking.handler';
import { NoShowBookingHandler } from '../../../src/modules/bookings/no-show-booking/no-show-booking.handler';
import { BookingFinanceLedgerService } from '../../../src/modules/finance/booking-finance/booking-finance-ledger.service';
import { BookingExpiryCron } from '../../../src/modules/ops/cron-tasks/booking-expiry.cron';
import { createRealE2eApp } from '../../helpers/create-real-e2e-app';

const describeReal = process.env.REAL_E2E_DATABASE_URL ? describe : describe.skip;

// AppModule + real disposable PostgreSQL. External providers remain mocked by
// setup-e2e; these cases prove stored booking/financial effects, not delivery.
describeReal('Booking lifecycle policy preserves money and legacy records (real DB)', () => {
  jest.setTimeout(60_000);
  let app: INestApplication;
  let prisma: PrismaService;
  let sequence = Math.floor(Math.random() * 100_000_000) + 500_000_000;

  beforeAll(async () => {
    ({ app, prisma } = await createRealE2eApp());
  });
  afterAll(async () => { if (app) await app.close(); });

  async function booking(status: BookingStatus, expiresAt: Date | null = null, historical = false) {
    const scheduledAt = new Date(Date.now() + 5 * 86_400_000);
    return prisma.booking.create({
      data: {
        branchId: randomUUID(), clientId: randomUUID(), employeeId: randomUUID(),
        serviceId: randomUUID(), bookingNumber: sequence++, status,
        deliveryType: 'IN_PERSON', source: 'RECEPTION', durationMins: 60,
        scheduledAt, endsAt: new Date(scheduledAt.getTime() + 3_600_000),
        price: 30_000, currency: 'SAR', expiresAt,
        isHistoricalImport: historical,
        createdAt: new Date(Date.now() - 30 * 86_400_000),
      },
    });
  }

  async function partialInvoice(row: Awaited<ReturnType<typeof booking>>) {
    return prisma.invoice.create({
      data: {
        bookingId: row.id, branchId: row.branchId, clientId: row.clientId,
        employeeId: row.employeeId, subtotal: 30_000, vatRate: 0, vatAmt: 0,
        total: 30_000, currency: 'SAR', status: 'PARTIALLY_PAID',
        payments: { create: { amount: 10_000, method: 'CASH', status: 'COMPLETED' } },
      },
      include: { payments: true },
    });
  }

  async function discountedPayAtClinicBooking() {
    const row = await booking(BookingStatus.CONFIRMED);
    return prisma.booking.update({
      where: { id: row.id },
      data: { payAtClinic: true, currency: 'USD', price: 30_001, discountedPrice: 23_457 },
    });
  }

  async function withVatRate(rate: string, run: () => Promise<void>) {
    const previous = await prisma.organizationSettings.findFirst({ orderBy: { createdAt: 'desc' } });
    const settings = previous
      ? await prisma.organizationSettings.update({ where: { id: previous.id }, data: { vatRate: rate } })
      : await prisma.organizationSettings.create({ data: { vatRate: rate } });
    try {
      await run();
    } finally {
      if (previous) {
        await prisma.organizationSettings.update({ where: { id: previous.id }, data: { vatRate: previous.vatRate } });
      } else {
        await prisma.organizationSettings.delete({ where: { id: settings.id } });
      }
    }
  }

  async function assertCompletionInvoice(bookingId: string, vatRate: string, vat: string, total: string) {
    const invoices = await prisma.invoice.findMany({ where: { bookingId } });
    expect(invoices).toHaveLength(1);
    const invoice = invoices[0];
    expect(invoice.currency).toBe('USD');
    // Completion intentionally invoices the stored net price. The booking's
    // 6,544-halalah reduction is already in subtotal; do not subtract it twice.
    expect(invoice.subtotal.toString()).toBe('23457');
    expect(invoice.discountAmt.toString()).toBe('0');
    expect(invoice.vatRate.toString()).toBe(vatRate);
    expect(invoice.vatAmt.toString()).toBe(vat);
    expect(invoice.total.toString()).toBe(total);
    expect(invoice.status).toBe('ISSUED');
    expect(invoice.issuedAt).toBeInstanceOf(Date);
    expect(await prisma.payment.count({ where: { invoiceId: invoice.id } })).toBe(0);
    expect(await prisma.bookingStatusLog.findMany({ where: { bookingId } })).toEqual([
      expect.objectContaining({ fromStatus: 'CONFIRMED', toStatus: 'COMPLETED', changedBy: 'test' }),
    ]);
    const completed = await prisma.booking.findUniqueOrThrow({ where: { id: bookingId } });
    expect(completed.status).toBe('COMPLETED');
    expect(completed.completedAt).toBeInstanceOf(Date);
    expect(invoice.issuedAt!.getTime()).toBeGreaterThanOrEqual(completed.completedAt!.getTime());
    expect(completed.currency).toBe('USD');
    expect(completed.price.toString()).toBe('30001');
    expect(completed.discountedPrice!.toString()).toBe('23457');
    return invoice;
  }

  it.each([
    ['0', '0', '23457'],
    ['0.15', '3519', '26976'],
  ])('persists discounted pay-at-clinic currency and integer totals at VAT %s', async (rate, vat, total) => {
    await withVatRate(rate, async () => {
      const row = await discountedPayAtClinicBooking();
      await app.get(CompleteBookingHandler).execute({ bookingId: row.id, changedBy: 'test' });
      await assertCompletionInvoice(row.id, rate, vat, total);
    });
  });

  it('completes pay-at-clinic without replacing or modifying an existing invoice or payment', async () => {
    const row = await discountedPayAtClinicBooking();
    const invoice = await partialInvoice(row);
    await app.get(CompleteBookingHandler).execute({ bookingId: row.id, changedBy: 'test' });

    expect(await prisma.invoice.findMany({ where: { bookingId: row.id }, include: { payments: true } }))
      .toEqual([invoice]);
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: row.id } })).status).toBe('COMPLETED');
    expect(await prisma.bookingStatusLog.count({ where: { bookingId: row.id, toStatus: 'COMPLETED' } })).toBe(1);
  });

  it('serializes concurrent completion attempts into one invoice and one status log', async () => {
    await withVatRate('0.15', async () => {
      const row = await discountedPayAtClinicBooking();
      // This handler reads a whole row by `where` and awaits it; the spy needs
      // only that Promise contract, not Prisma's fluent relation accessors.
      const bookingReader: {
        findFirst(args?: Pick<Prisma.BookingFindFirstArgs, 'where'>): Promise<Booking | null>;
      } = prisma.booking;
      const originalFindFirst = bookingReader.findFirst.bind(bookingReader);
      let reads = 0;
      let release!: () => void;
      const bothRead = new Promise<void>(resolve => { release = resolve; });
      // Force both requests to observe CONFIRMED before either can write.
      // The real conditional UPDATE must reject the stale second transition.
      const read = jest.spyOn(bookingReader, 'findFirst').mockImplementation(async args => {
        const result = await originalFindFirst(args);
        if (args?.where?.id === row.id) {
          reads++;
          if (reads === 2) release();
          await bothRead;
        }
        return result;
      });
      try {
        const complete = app.get(CompleteBookingHandler);
        const results = await Promise.allSettled([
          complete.execute({ bookingId: row.id, changedBy: 'test' }),
          complete.execute({ bookingId: row.id, changedBy: 'test' }),
        ]);
        expect(reads).toBe(2);
        expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(1);
        const failures = results.filter((result): result is PromiseRejectedResult => result.status === 'rejected');
        expect(failures).toHaveLength(1);
        expect(failures[0].reason.message).toContain('status changed concurrently');
        await assertCompletionInvoice(row.id, '0.15', '3519', '26976');
      } finally {
        release();
        read.mockRestore();
      }
    });
  });

  it('rolls back the invoice, booking transition and status log if completion fails after insertion', async () => {
    const row = await discountedPayAtClinicBooking();
    const ledger = app.get(BookingFinanceLedgerService);
    const ensure = ledger.ensureBookingInvoiceInTx.bind(ledger);
    let insertedInvoiceId: string | undefined;
    const failure = new Error('injected failure after real invoice insertion');
    const insertion = jest.spyOn(ledger, 'ensureBookingInvoiceInTx').mockImplementationOnce(async (tx, cmd) => {
      const result = await ensure(tx, cmd);
      insertedInvoiceId = result?.id;
      expect(await tx.invoice.count({ where: { bookingId: row.id } })).toBe(1);
      throw failure;
    });
    try {
      await expect(app.get(CompleteBookingHandler).execute({ bookingId: row.id, changedBy: 'test' }))
        .rejects.toThrow(failure);
      expect(insertedInvoiceId).toBeDefined();
      expect(await prisma.booking.findUniqueOrThrow({ where: { id: row.id } })).toEqual(row);
      expect(await prisma.invoice.count({ where: { bookingId: row.id } })).toBe(0);
      expect(await prisma.payment.count({ where: { invoiceId: insertedInvoiceId! } })).toBe(0);
      expect(await prisma.bookingStatusLog.count({ where: { bookingId: row.id } })).toBe(0);
      expect(await prisma.outboxEvent.count({ where: { aggregateId: row.id } })).toBe(0);
    } finally {
      insertion.mockRestore();
    }
  });

  it.each([BookingStatus.PENDING, BookingStatus.AWAITING_PAYMENT])(
    'leaves a month-old %s without an explicit deadline completely unchanged', async status => {
      const row = await booking(status);
      await app.get(BookingExpiryCron).execute();
      await expect(app.get(ExpireBookingHandler).execute({ bookingId: row.id, changedBy: 'test' }))
        .rejects.toThrow();
      expect(await prisma.booking.findUniqueOrThrow({ where: { id: row.id } })).toEqual(row);
      expect(await prisma.bookingStatusLog.count({ where: { bookingId: row.id } })).toBe(0);
      expect(await prisma.outboxEvent.count({ where: { aggregateId: row.id } })).toBe(0);
    },
  );

  it('expires an explicit elapsed hold but preserves future and historical deadlines', async () => {
    const elapsed = await booking(BookingStatus.AWAITING_PAYMENT, new Date(Date.now() - 60_000));
    const future = await booking(BookingStatus.AWAITING_PAYMENT, new Date(Date.now() + 60_000));
    const historical = await booking(BookingStatus.PENDING, new Date(Date.now() - 60_000), true);
    await app.get(BookingExpiryCron).execute();
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: elapsed.id } })).status)
      .toBe(BookingStatus.EXPIRED);
    expect(await prisma.booking.findUniqueOrThrow({ where: { id: future.id } })).toEqual(future);
    expect(await prisma.booking.findUniqueOrThrow({ where: { id: historical.id } })).toEqual(historical);
  });

  it('checks in and completes a deposit booking while its unpaid balance stays owed', async () => {
    const row = await booking(BookingStatus.DEPOSIT_PAID, new Date(Date.now() - 60_000));
    const invoice = await partialInvoice(row);
    await app.get(BookingExpiryCron).execute();
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: row.id } })).status)
      .toBe(BookingStatus.DEPOSIT_PAID);
    const arrived = await app.get(CheckInBookingHandler).execute({ bookingId: row.id, changedBy: 'test' });
    expect(arrived.status).toBe(BookingStatus.DEPOSIT_PAID);
    expect(arrived.checkedInAt).not.toBeNull();
    await app.get(CompleteBookingHandler).execute({ bookingId: row.id, changedBy: 'test' });
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: row.id } })).status)
      .toBe(BookingStatus.COMPLETED);
    expect(await prisma.invoice.findUniqueOrThrow({ where: { id: invoice.id }, include: { payments: true } }))
      .toEqual(invoice);
    expect(Number(invoice.total) - invoice.payments.reduce((sum, p) => sum + Number(p.amount), 0)).toBe(20_000);
  });

  it('allows arrival of an unpaid reception-confirmed booking without changing the invoice', async () => {
    const row = await booking(BookingStatus.CONFIRMED);
    const invoice = await prisma.invoice.create({
      data: {
        bookingId: row.id, branchId: row.branchId, clientId: row.clientId,
        employeeId: row.employeeId, subtotal: 30_000, vatRate: 0, vatAmt: 0,
        total: 30_000, currency: 'SAR', status: 'ISSUED',
      },
    });
    await app.get(BookingExpiryCron).execute();
    const arrived = await app.get(CheckInBookingHandler).execute({ bookingId: row.id, changedBy: 'test' });
    expect(arrived.status).toBe(BookingStatus.CONFIRMED);
    expect(arrived.checkedInAt).not.toBeNull();
    expect(await prisma.invoice.findUniqueOrThrow({ where: { id: invoice.id } })).toEqual(invoice);
    expect(await prisma.payment.count({ where: { invoiceId: invoice.id } })).toBe(0);
  });

  it('records no-show for a deposit booking without refunding its money', async () => {
    const row = await booking(BookingStatus.DEPOSIT_PAID);
    const invoice = await partialInvoice(row);
    await app.get(NoShowBookingHandler).execute({ bookingId: row.id, changedBy: 'test' });
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: row.id } })).status)
      .toBe(BookingStatus.NO_SHOW);
    expect(await prisma.invoice.findUniqueOrThrow({ where: { id: invoice.id }, include: { payments: true } }))
      .toEqual(invoice);
    expect(await prisma.refundRequest.count({ where: { invoiceId: invoice.id } })).toBe(0);
  });
});
