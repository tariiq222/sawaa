import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { OtpChannel } from '@prisma/client';
import { AuthenticaClient } from '../../../infrastructure/authentica';
import { NotificationChannel } from './notification-channel';

export class SmsChannelNotConfiguredError extends ServiceUnavailableException {
  constructor() { super({ code: 'delivery_unavailable' }); }
}

@Injectable()
export class SmsChannelAdapter implements NotificationChannel {
  private readonly logger = new Logger(SmsChannelAdapter.name);
  readonly kind = OtpChannel.SMS;

  constructor(private readonly authentica: AuthenticaClient) {}

  assertAvailable(): void {
    if (!this.authentica.isConfigured()) throw new SmsChannelNotConfiguredError();
  }

  async send(identifier: string, code: string, _organizationId?: string): Promise<void> {
    this.assertAvailable();

    try {
      await this.authentica.sendOtp({ channel: 'SMS', identifier, code });
    } catch (err) {
      this.logger.error('SmsChannelAdapter: OTP provider failure');
      throw err;
    }
  }
}
