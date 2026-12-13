import { NOTIFICATION_OUTBOX_CONSUMERS, NOTIFICATION_OUTBOX_PAYLOAD_VERSION, notificationSourceKey as commsSourceKey } from '../../modules/comms/notification-outbox/notification-outbox.types';
import {
  CLIENT_ENROLLED_CONSUMERS,
  NOTIFICATION_INTENT_PAYLOAD_VERSION,
  notificationSourceKey,
} from './capture.contract';

/** Persisted values remain compatible with rows captured before this extraction. */
describe('notification intent capture contract', () => {
  it('uses the same consumer keys comms dispatches on', () => {
    expect(CLIENT_ENROLLED_CONSUMERS).toEqual({ CLIENT: 'comms.client-enrolled-client.v2', STAFF: 'comms.client-enrolled-staff.v2' });
    expect(CLIENT_ENROLLED_CONSUMERS.CLIENT).toBe(NOTIFICATION_OUTBOX_CONSUMERS.CLIENT_ENROLLED_CLIENT);
    expect(CLIENT_ENROLLED_CONSUMERS.STAFF).toBe(NOTIFICATION_OUTBOX_CONSUMERS.CLIENT_ENROLLED_STAFF);
  });

  it('uses the same payload version', () => {
    expect(NOTIFICATION_INTENT_PAYLOAD_VERSION).toBe(1);
    expect(NOTIFICATION_OUTBOX_PAYLOAD_VERSION).toBe(NOTIFICATION_INTENT_PAYLOAD_VERSION);
  });

  it('builds the same client-enrolled source key comms rebuilds on reconcile', () => {
    const clientId = 'client-123';
    expect(notificationSourceKey.clientEnrolled(clientId)).toBe('client-enrolled:client-123');
    expect(commsSourceKey.clientEnrolled).toBe(notificationSourceKey.clientEnrolled);
  });
});
