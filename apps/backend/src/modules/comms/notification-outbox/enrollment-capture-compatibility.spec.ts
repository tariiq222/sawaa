import type { Prisma } from '@prisma/client';
import { createPrismaMock } from '../../../../test/factories';
import { PrismaService } from '../../../infrastructure/database';
import {
  CLIENT_ENROLLED_CONSUMERS,
  NOTIFICATION_INTENT_PAYLOAD_VERSION,
  notificationSourceKey,
} from '../../../common/notification-intent/capture.contract';
import { CaptureNotificationIntentHandler } from '../../../common/notification-intent/capture-notification-intent.handler';
import { MaterializeNotificationIntentHandler } from './materialize-notification-intent.handler';
import { ResolveNotificationIntentOwnershipHandler } from './resolve-notification-intent-ownership.handler';

describe('enrollment capture compatibility with current consumers', () => {
  it.each([
    { consumerKey: CLIENT_ENROLLED_CONSUMERS.CLIENT, kind: 'client-enrolled-client', recipientId: 'client-1' },
    { consumerKey: CLIENT_ENROLLED_CONSUMERS.STAFF, kind: 'client-enrolled-staff', recipientId: 'admin-1' },
  ])('captures and materializes $consumerKey once across replay', async ({ consumerKey, kind, recipientId }) => {
    let stored: Record<string, unknown> | null = null;
    const prisma = createPrismaMock({
      notificationIntent: {
        findUnique: jest.fn(async () => stored),
        create: jest.fn(async ({ data }) => {
          stored = { ...data, id: 'intent-1', status: 'PENDING', expiresAt: null };
          return stored;
        }),
        update: jest.fn(async ({ data }) => {
          stored = { ...stored, ...data };
          return stored;
        }),
      },
      notification: { create: { id: 'notification-1' } },
      notificationDelivery: { createMany: { count: 1 } },
      client: { findUnique: { id: 'client-1', isActive: true, deletedAt: null, pushEnabled: false } },
      user: { findMany: [{ id: 'admin-1', role: 'ADMIN' }] },
      fcmToken: { findMany: [] },
    }, { $queryRaw: [{ id: 'intent-1' }] });
    const db = prisma as unknown as PrismaService;
    const capture = new CaptureNotificationIntentHandler(db);
    const command = {
      sourceKey: notificationSourceKey.clientEnrolled('client-1'),
      consumerKey,
      payloadVersion: NOTIFICATION_INTENT_PAYLOAD_VERSION,
      payload: { kind, clientId: 'client-1', name: 'سارة' },
      occurredAt: new Date('2026-12-13T10:00:00.000Z'),
    };

    // The source transaction captures; event replay finds the identical durable row.
    expect(await capture.execute(command, prisma as unknown as Prisma.TransactionClient)).toBe('intent-1');
    expect(await capture.execute(command)).toBe('intent-1');
    expect(prisma.notificationIntent.create).toHaveBeenCalledTimes(1);
    expect(await new ResolveNotificationIntentOwnershipHandler(db).execute({
      sourceKey: command.sourceKey, consumerKey,
    })).toBe('intent-1');

    const consumer = new MaterializeNotificationIntentHandler(db);
    await consumer.execute('intent-1');
    await consumer.execute('intent-1');
    expect(prisma.notification.create).toHaveBeenCalledTimes(1);
    expect(prisma.notification.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ recipientId }),
    }));
    expect(prisma.notificationDelivery.createMany).toHaveBeenCalledTimes(1);
    expect(stored).toEqual(expect.objectContaining({
      sourceKey: 'client-enrolled:client-1', consumerKey, payloadVersion: 1, status: 'MATERIALIZED',
    }));
  });
});
