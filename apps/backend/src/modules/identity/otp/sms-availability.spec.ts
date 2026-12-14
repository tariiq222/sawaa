import { Test, type TestingModule } from '@nestjs/testing';
import { createPrismaMock } from '../../../../test/factories';
import { PrismaService } from '../../../infrastructure/database';
import { AuthenticaClient } from '../../../infrastructure/authentica';
import { SmsChannelAdapter } from '../../comms/notification-channel/sms-channel.adapter';
import { NotificationChannelRegistry } from '../../comms/notification-channel/notification-channel-registry';
import { RequestOtpHandler } from './request-otp.handler';
import { RequestDashboardOtpHandler } from '../request-dashboard-otp/request-dashboard-otp.handler';
import { RequestMobileLoginOtpHandler } from '../request-mobile-login-otp/request-mobile-login-otp.handler';
import { RegisterMobileUserHandler } from '../register-mobile-user/register-mobile-user.handler';
import { MobileEmailDelivery } from '../mobile-email-entry/mobile-email-delivery';
import { MobileEmailPhoneDispatch } from '../mobile-email-entry/mobile-email-phone-dispatch';
import { RequestEmailEntryPhoneHandler } from '../mobile-email-entry/request-email-entry-phone.handler';
import { ResendEmailEntryPhoneHandler } from '../mobile-email-entry/resend-email-entry-phone.handler';
import { RequestPhoneEntryHandler } from '../mobile-phone-entry/request-phone-entry.handler';
import { ResendPhoneEntryHandler } from '../mobile-phone-entry/resend-phone-entry.handler';
import { RequestClientPhoneHandler } from '../client-phone/request-client-phone.handler';
import { RequestEmployeeContactHandler } from '../employee-contact/request-employee-contact.handler';

describe('SMS unavailable before issuing a challenge', () => {
  const phone = '+966512345678';
  const touched = jest.fn(() => { throw new Error('Unexpected lookup, send or write'); });
  let app: TestingModule;
  beforeAll(async () => {
    const prisma = createPrismaMock({
      user: { findFirst: touched, findMany: touched }, client: { findMany: touched },
    });
    app = await Test.createTestingModule({
      providers: [
        { provide: AuthenticaClient, useValue: { isConfigured: () => false, sendOtp: touched } },
        { provide: PrismaService, useValue: prisma },
        SmsChannelAdapter, NotificationChannelRegistry, MobileEmailDelivery, MobileEmailPhoneDispatch,
        RequestOtpHandler, RequestDashboardOtpHandler, RequestMobileLoginOtpHandler, RegisterMobileUserHandler,
        RequestEmailEntryPhoneHandler, ResendEmailEntryPhoneHandler, RequestPhoneEntryHandler,
        ResendPhoneEntryHandler, RequestClientPhoneHandler, RequestEmployeeContactHandler,
      ],
    }).useMocker(() => ({
      normalize: () => phone, get: touched, getClient: touched, transaction: touched,
      withTransaction: touched, reserve: touched, send: touched, execute: touched,
    })).compile();
  });
  afterAll(async () => { await app.close(); });
  beforeEach(() => { touched.mockClear(); });

  const requests: Record<string, () => Promise<unknown>> = {
    public: () => app.get(RequestOtpHandler).execute({ channel: 'SMS', identifier: phone, purpose: 'GUEST_BOOKING' }),
    dashboard: () => app.get(RequestDashboardOtpHandler).execute({ identifier: phone }),
    login: () => app.get(RequestMobileLoginOtpHandler).execute({ identifier: phone }),
    registration: () => app.get(RegisterMobileUserHandler).execute({ phone, email: 'user@example.test', firstName: 'Test', lastName: 'Name' }),
    phoneEntry: () => app.get(RequestPhoneEntryHandler).execute({ phone }),
    phoneResend: () => app.get(ResendPhoneEntryHandler).execute({ challengeId: 'previous' }),
    emailLink: () => app.get(RequestEmailEntryPhoneHandler).execute({ phone, continuationToken: 'link' }),
    emailLinkResend: () => app.get(ResendEmailEntryPhoneHandler).execute({ continuationToken: 'link', phoneChallengeId: 'previous' }),
    client: () => app.get(RequestClientPhoneHandler).execute('client', { phone }),
    employee: () => app.get(RequestEmployeeContactHandler).execute('employee', { channel: 'SMS', identifier: phone }),
  };

  it.each(Object.keys(requests))('%s stops before account lookup, quota or challenge rotation', async key => {
    await expect(requests[key]()).rejects.toMatchObject({ status: 503, response: { code: 'delivery_unavailable' } });
    expect(touched).not.toHaveBeenCalled();
  });
});
