import {
  Injectable,
  BadRequestException,
  HttpException,
  HttpStatus,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClsService } from 'nestjs-cls';
import { randomInt } from 'crypto';
import * as bcrypt from 'bcryptjs';
import { PrismaService, TransactionService } from '../../../infrastructure/database';
import { SINGLE_TENANT_CONTEXT_ID, SYSTEM_CONTEXT_CLS_KEY } from '../../../common/constants';
import { NotificationChannelRegistry } from '../../comms/notification-channel/notification-channel-registry';
import { RedisService } from '../../../infrastructure/cache/redis.service';
import { RequestOtpDto } from './request-otp.dto';
import { maskIdentifier } from '../../../common/helpers/mask-pii.helper';
import { ReviewOtpHandler } from '../review-otp/review-otp.handler';

const OTP_EXPIRY_MINUTES = 5;
const OTP_MIN = 1000;
const OTP_MAX = 10_000; // exclusive upper bound for randomInt → yields 4 digits
const MAX_REQUESTS_PER_IDENTIFIER_PER_HOUR = 5;
const OTP_COOLDOWN_SECONDS = 60;

export type RequestOtpCommand = RequestOtpDto;

@Injectable()
export class RequestOtpHandler {
  private readonly logger = new Logger(RequestOtpHandler.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly rlsTransaction: TransactionService,
    private readonly channelRegistry: NotificationChannelRegistry,
    private readonly config: ConfigService,
    private readonly cls: ClsService,
    private readonly redisService: RedisService,
    private readonly reviewOtp: ReviewOtpHandler,
  ) {}

  async execute(dto: RequestOtpCommand): Promise<{ success: boolean }> {
    if (dto.channel === 'EMAIL') {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(dto.identifier)) {
        throw new BadRequestException('Invalid email address');
      }
    }

    if (dto.channel === 'SMS') this.channelRegistry.assertSmsAvailable();

    // Per-identifier cooldown: prevent SMS-bombing a single victim
    const cooldownKey = `otp:cooldown:${SINGLE_TENANT_CONTEXT_ID}:${dto.identifier}:${dto.purpose}`;
    const redis = this.redisService.getClient();
    // SET key 1 NX EX 60 — atomically set only if not exists, expire in 60s
    const set = await redis.set(cooldownKey, '1', 'EX', OTP_COOLDOWN_SECONDS, 'NX');
    if (set === null) {
      throw new HttpException('Please wait before requesting another OTP', HttpStatus.TOO_MANY_REQUESTS);
    }

    const contextId = SINGLE_TENANT_CONTEXT_ID;

    return this.cls.run(async () => {
      this.logger.warn('systemContext bypass activated', { context: 'RequestOtpHandler' });
      this.cls.set(SYSTEM_CONTEXT_CLS_KEY, true);

      // Fix C — per-identifier rate limit: max 5 requests per hour
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
      const recentCount = await this.prisma.otpCode.count({
        where: {
          identifier: dto.identifier,
          purpose: dto.purpose,
          createdAt: { gt: oneHourAgo },
        },
      });
      if (recentCount >= MAX_REQUESTS_PER_IDENTIFIER_PER_HOUR) {
        throw new HttpException('Too many OTP requests for this identifier', HttpStatus.TOO_MANY_REQUESTS);
      }

      // Use crypto.randomInt (CSPRNG) — OTP codes must not be predictable.
      // randomInt(min, max) returns an int in [min, max); with [1000, 10000)
      // every result is exactly 4 digits, so no zero-padding is needed.
      const rawCode = randomInt(OTP_MIN, OTP_MAX).toString();
      const randomHash = await bcrypt.hash(rawCode, 10);
      let reviewChallenge = false;

      const created = await this.rlsTransaction.withTransaction(async (tx) => {
        const review = await this.reviewOtp.execute(dto, tx);
        reviewChallenge = review !== null;
        const codeHash = review?.codeHash ?? randomHash;
        const expiresAt = new Date(Math.min(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000, review?.expiresAt.getTime() ?? Infinity));
        // bypassRls: OTP codes are verified in system context; organizationId is legacy-only.
        await tx.otpCode.updateMany({
          where: {
            identifier: dto.identifier,
            purpose: dto.purpose,
            consumedAt: null,
            expiresAt: { gt: new Date() },
          },
          data: { consumedAt: new Date() },
        });

        return tx.otpCode.create({
          data: {
            channel: dto.channel,
            identifier: dto.identifier,
            codeHash,
            purpose: dto.purpose,
            expiresAt,
          },
          select: { id: true },
        });
      });

      // The configured code is supplied privately to App Review, never sent to a provider.
      if (reviewChallenge) return { success: true };

      try {
        const channel = this.channelRegistry.resolve(dto.channel);
        // Legacy channel signature still accepts organizationId; pass the fixed
        // single-tenant context so caller-supplied values cannot select config.
        await channel.send(dto.identifier, rawCode, contextId);
      } catch (err) {
        // Surface send failures: roll back the persisted OTP row so the user
        // can retry without burning their per-hour quota, then bubble up a
        // 503 so the mobile client shows a real error instead of a silent
        // "OTP sent" toast.
        this.logger.error(
          `Failed to send OTP via ${dto.channel} to ${maskIdentifier(dto.identifier)}`,
          err,
        );
        try {
          await this.prisma.otpCode.delete({ where: { id: created.id } });
        } catch (cleanupErr) {
          this.logger.error(
            `Failed to clean up OTP row ${created.id} after send failure`,
            cleanupErr,
          );
        }
        throw new ServiceUnavailableException('Failed to send OTP. Please try again.');
      }

      return { success: true };
    });
  }
}
