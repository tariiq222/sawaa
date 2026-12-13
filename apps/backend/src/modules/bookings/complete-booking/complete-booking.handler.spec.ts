import { BadRequestException, NotFoundException } from '@nestjs/common';
import { BookingStatus, Prisma } from '@prisma/client';
import { CompleteBookingHandler } from './complete-booking.handler';
import { buildBooking, buildInvoice, createPrismaMock } from '../../../../test/factories';
import { BookingFinanceLedgerService } from '../../finance/booking-finance/booking-finance-ledger.service';

const mockBooking = buildBooking({ id: 'book-1' });
const buildPrisma = () => {
  const prisma = createPrismaMock({
    booking: {
      findFirst: jest.fn(), findUnique: mockBooking, updateMany: { count: 1 },
    },
    bookingStatusLog: { create: { id: 'log-1' } },
    invoice: { findUnique: null, create: buildInvoice() },
    packageCreditUsage: {
      findFirst: { id: 'usage-1', creditId: 'credit-1' }, update: { id: 'usage-1' },
    },
    packageCredit: {
      findUnique: { purchaseId: 'purchase-1', totalQuantity: 10, usedQuantity: 0 },
      update: { id: 'credit-1' },
    },
    organizationSettings: { findFirst: { vatRate: new Prisma.Decimal(0) } },
  }, { $queryRaw: jest.fn().mockResolvedValue([{ id: 'purchase-1', status: 'ACTIVE' }]) });
  prisma.booking.findFirst.mockImplementation(() => prisma.booking.findUnique());
  return prisma;
};
const buildRlsTransaction = (prisma: ReturnType<typeof buildPrisma>) => ({
  withTransaction: jest.fn((fn: (tx: unknown) => Promise<unknown>) => fn(prisma)),
});

const buildLedger = () => ({
  ensureBookingInvoiceInTx: jest.fn().mockResolvedValue(null),
});

describe('CompleteBookingHandler', () => {
  it('accepts DEPOSIT_PAID without settling its outstanding balance', async () => {
    const prisma = buildPrisma();
    prisma.booking.findUnique.mockResolvedValue({ ...mockBooking, status: BookingStatus.DEPOSIT_PAID, checkedInAt: null });
    await new CompleteBookingHandler(prisma as never, buildRlsTransaction(prisma) as never, buildLedger() as never).execute({ bookingId: 'book-1', changedBy: 'user-42' });
    const { where, data } = prisma.booking.updateMany.mock.calls[0][0];
    expect(where.status).toBe(BookingStatus.DEPOSIT_PAID);
    expect(data.status).toBe(BookingStatus.COMPLETED);
    expect(data).not.toHaveProperty('paidAmount');
    expect(data).not.toHaveProperty('remainingAmount');
    expect(prisma.bookingStatusLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ fromStatus: BookingStatus.DEPOSIT_PAID, toStatus: BookingStatus.COMPLETED }),
    });
  });

  it('completes CONFIRMED booking', async () => {
    const prisma = buildPrisma();
    prisma.booking.findUnique = jest.fn().mockResolvedValue({ ...mockBooking, status: BookingStatus.CONFIRMED });
    await new CompleteBookingHandler(prisma as never, buildRlsTransaction(prisma) as never, buildLedger() as never).execute({ bookingId: 'book-1', changedBy: 'user-42' });
    expect(prisma.booking.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: BookingStatus.COMPLETED }) }),
    );
  });

  it('throws BadRequestException when booking is not CONFIRMED', async () => {
    const prisma = buildPrisma();
    prisma.booking.findUnique = jest.fn().mockResolvedValue({ ...mockBooking, status: BookingStatus.CANCELLED });
    await expect(
      new CompleteBookingHandler(prisma as never, buildRlsTransaction(prisma) as never, buildLedger() as never).execute({ bookingId: 'book-1', changedBy: 'user-42' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('throws NotFoundException when not found', async () => {
    const prisma = buildPrisma();
    prisma.booking.findUnique = jest.fn().mockResolvedValue(null);
    await expect(
      new CompleteBookingHandler(prisma as never, buildRlsTransaction(prisma) as never, buildLedger() as never).execute({ bookingId: 'bad', changedBy: 'user-42' }),
    ).rejects.toThrow(NotFoundException);
  });
});

describe('CompleteBookingHandler — package credit consumption', () => {
  it('consumes the session when a booking is completed without a check-in', async () => {
    const prisma = buildPrisma();
    const packageBooking = { ...mockBooking, status: BookingStatus.CONFIRMED, packageCreditId: 'credit-1' };
    prisma.booking.findUnique.mockResolvedValue(packageBooking);

    await new CompleteBookingHandler(prisma as never, buildRlsTransaction(prisma) as never, buildLedger() as never).execute({ bookingId: 'book-1', changedBy: 'user-42' });

    expect(prisma.packageCreditUsage.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { bookingId: 'book-1', status: 'RESERVED' } }),
    );
    expect(prisma.packageCredit.update).toHaveBeenCalledWith({
      where: { id: 'credit-1' },
      data: { reservedQuantity: { decrement: 1 }, usedQuantity: { increment: 1 } },
    });
  });

  it('does not touch the package credit when the booking was not package-funded', async () => {
    const prisma = buildPrisma();
    const paidBooking = { ...mockBooking, status: BookingStatus.CONFIRMED, packageCreditId: null };
    prisma.booking.findUnique.mockResolvedValue(paidBooking);

    await new CompleteBookingHandler(prisma as never, buildRlsTransaction(prisma) as never, buildLedger() as never).execute({ bookingId: 'book-1', changedBy: 'user-42' });

    expect(prisma.packageCreditUsage.findFirst).not.toHaveBeenCalled();
    expect(prisma.packageCredit.update).not.toHaveBeenCalled();
  });
});

describe('CompleteBookingHandler — status log', () => {
  it('writes a BookingStatusLog entry on complete', async () => {
    const prisma = buildPrisma();
    const confirmedBooking = { ...mockBooking, status: BookingStatus.CONFIRMED };
    prisma.booking.findUnique.mockResolvedValue(confirmedBooking);
    const handler = new CompleteBookingHandler(prisma as never, buildRlsTransaction(prisma) as never, buildLedger() as never);

    await handler.execute({ bookingId: 'book-1', changedBy: 'user-42' });

    expect(prisma.bookingStatusLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        fromStatus: BookingStatus.CONFIRMED,
        toStatus: BookingStatus.COMPLETED,
        changedBy: 'user-42',
      }),
    });
  });
});

describe('payAtClinic invoice creation', () => {
  it.each(['SAR', 'USD'])('preserves stored %s currency through the real ledger for a discounted completion', async currency => {
    const prisma = buildPrisma();
    prisma.booking.findUnique.mockResolvedValue(buildBooking({
      id: 'book-1', status: BookingStatus.CONFIRMED, payAtClinic: true,
      price: new Prisma.Decimal(30_001), discountedPrice: new Prisma.Decimal(23_457), currency,
    }));
    // Match the database's SAR column default: a SAR-only regression would pass
    // even if the handler accidentally omitted the booking's currency again.
    prisma.invoice.create.mockImplementation(({ data }) => buildInvoice({ currency: 'SAR', ...data }));
    const ledger = new BookingFinanceLedgerService();

    await new CompleteBookingHandler(prisma as never, buildRlsTransaction(prisma) as never, ledger)
      .execute({ bookingId: 'book-1', changedBy: 'user-42' });

    const saved = prisma.invoice.create.mock.results[0].value;
    expect(saved.currency).toBe(currency);
    const data = prisma.invoice.create.mock.calls[0][0].data;
    expect(data.subtotal.toString()).toBe('23457');
    expect(data.discountAmt.toString()).toBe('0');
    expect(data.vatAmt.toString()).toBe('0');
    expect(data.total.toString()).toBe('23457');
    expect(data.status).toBe('ISSUED');
    expect(data.issuedAt).toBeInstanceOf(Date);
  });

  it('asks the ledger to create a payAtClinic invoice on completion', async () => {
    const prisma = buildPrisma();
    const ledger = buildLedger();
    const confirmedBooking = {
      ...mockBooking,
      status: BookingStatus.CONFIRMED,
      payAtClinic: true,
      price: new Prisma.Decimal(100),
      discountedPrice: null,
      currency: 'SAR',
    };
    prisma.booking.findUnique = jest.fn().mockResolvedValue(confirmedBooking);

    await new CompleteBookingHandler(prisma as never, buildRlsTransaction(prisma) as never, ledger as never).execute({ bookingId: 'book-1', changedBy: 'user-42' });

    expect(ledger.ensureBookingInvoiceInTx).toHaveBeenCalledTimes(1);
    const cmd = ledger.ensureBookingInvoiceInTx.mock.calls[0][1];
    expect(cmd.subtotal.toString()).toBe('100');
    expect(cmd.issueMode).toBe('ISSUED');
  });

  it('does NOT create an invoice when payAtClinic is false', async () => {
    const prisma = buildPrisma();
    const confirmedBooking = {
      ...mockBooking,
      status: BookingStatus.CONFIRMED,
      payAtClinic: false,
    };
    prisma.booking.findUnique = jest.fn().mockResolvedValue(confirmedBooking);

    await new CompleteBookingHandler(prisma as never, buildRlsTransaction(prisma) as never, buildLedger() as never).execute({ bookingId: 'book-1', changedBy: 'user-42' });

    expect(prisma.invoice.create).not.toHaveBeenCalled();
  });

  it('delegates the duplicate-invoice no-op to the ledger', async () => {
    const prisma = buildPrisma();
    const ledger = buildLedger();
    const confirmedBooking = {
      ...mockBooking,
      status: BookingStatus.CONFIRMED,
      payAtClinic: true,
    };
    prisma.booking.findUnique = jest.fn().mockResolvedValue(confirmedBooking);

    await new CompleteBookingHandler(prisma as never, buildRlsTransaction(prisma) as never, ledger as never).execute({ bookingId: 'book-1', changedBy: 'user-42' });

    // The ledger owns the existing-invoice check; the handler still writes nothing.
    expect(ledger.ensureBookingInvoiceInTx).toHaveBeenCalledTimes(1);
    expect(prisma.invoice.create).not.toHaveBeenCalled();
  });

  it('passes discountedPrice as the ledger subtotal when present', async () => {
    const prisma = buildPrisma();
    const ledger = buildLedger();
    const confirmedBooking = {
      ...mockBooking,
      status: BookingStatus.CONFIRMED,
      payAtClinic: true,
      price: new Prisma.Decimal(100),
      discountedPrice: new Prisma.Decimal(80),
      currency: 'USD',
    };
    prisma.booking.findUnique = jest.fn().mockResolvedValue(confirmedBooking);

    await new CompleteBookingHandler(prisma as never, buildRlsTransaction(prisma) as never, ledger as never).execute({ bookingId: 'book-1', changedBy: 'user-42' });

    const cmd = ledger.ensureBookingInvoiceInTx.mock.calls[0][1];
    expect(cmd.subtotal.toString()).toBe('80');
    expect(cmd.currency).toBe('USD');
  });

  it('leaves the VAT rate to the ledger so OrganizationSettings stays the single source', async () => {
    const prisma = buildPrisma();
    const ledger = buildLedger();
    const confirmedBooking = {
      ...mockBooking,
      status: BookingStatus.CONFIRMED,
      payAtClinic: true,
      price: new Prisma.Decimal(200),
      discountedPrice: null,
      currency: 'SAR',
    };
    prisma.booking.findUnique = jest.fn().mockResolvedValue(confirmedBooking);

    await new CompleteBookingHandler(prisma as never, buildRlsTransaction(prisma) as never, ledger as never).execute({ bookingId: 'book-1', changedBy: 'user-42' });

    const cmd = ledger.ensureBookingInvoiceInTx.mock.calls[0][1];
    // The handler must not resolve or compute VAT itself any more.
    expect(cmd).not.toHaveProperty('vatRate');
    expect(prisma.organizationSettings.findFirst).not.toHaveBeenCalled();
    expect(cmd.subtotal.toString()).toBe('200');
  });

  it('keeps the discounted net amount as the ledger subtotal, leaving VAT to the ledger', async () => {
    const prisma = buildPrisma();
    const ledger = buildLedger();
    const confirmedBooking = {
      ...mockBooking,
      status: BookingStatus.CONFIRMED,
      payAtClinic: true,
      price: new Prisma.Decimal(10000),
      discountedPrice: new Prisma.Decimal(8000),
      currency: 'SAR',
    };
    prisma.booking.findUnique = jest.fn().mockResolvedValue(confirmedBooking);

    await new CompleteBookingHandler(prisma as never, buildRlsTransaction(prisma) as never, ledger as never).execute({ bookingId: 'book-1', changedBy: 'user-42' });

    const cmd = ledger.ensureBookingInvoiceInTx.mock.calls[0][1];
    expect(cmd.subtotal.toString()).toBe('8000');
    expect(cmd.issueMode).toBe('ISSUED');
    expect(cmd.issuedAt).toBeInstanceOf(Date);
  });
});

describe('CompleteBookingHandler — payAtClinic invoice', () => {
  it('delegates invoice creation to the finance ledger, not to Prisma directly', async () => {
    const prisma = buildPrisma();
    const ledger = buildLedger();
    prisma.booking.findUnique.mockResolvedValue({
      ...mockBooking,
      status: BookingStatus.CONFIRMED,
      payAtClinic: true,
      discountedPrice: null,
    });

    await new CompleteBookingHandler(
      prisma as never,
      buildRlsTransaction(prisma) as never,
      ledger as never,
    ).execute({ bookingId: 'book-1', changedBy: 'user-42' });

    expect(ledger.ensureBookingInvoiceInTx).toHaveBeenCalledTimes(1);
    const [txArg, cmd] = ledger.ensureBookingInvoiceInTx.mock.calls[0];
    expect(txArg).toBeDefined();
    expect(cmd).toMatchObject({
      bookingId: 'book-1',
      issueMode: 'ISSUED',
    });
    // The handler must no longer write the invoice itself.
    expect(prisma.invoice.create).not.toHaveBeenCalled();
  });

  it('does not call the ledger for a prepaid booking', async () => {
    const prisma = buildPrisma();
    const ledger = buildLedger();
    prisma.booking.findUnique.mockResolvedValue({
      ...mockBooking,
      status: BookingStatus.CONFIRMED,
      payAtClinic: false,
    });

    await new CompleteBookingHandler(
      prisma as never,
      buildRlsTransaction(prisma) as never,
      ledger as never,
    ).execute({ bookingId: 'book-1', changedBy: 'user-42' });

    expect(ledger.ensureBookingInvoiceInTx).not.toHaveBeenCalled();
  });
});
