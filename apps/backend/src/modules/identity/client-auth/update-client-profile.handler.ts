import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService, TransactionService } from '../../../infrastructure/database';
import { UpdateClientProfileDto } from './update-client-profile.dto';
import { GetMeHandler, type ClientProfile } from './get-me.handler';
import { normalizePhone } from '../../../common/phone/identifier-detector';
import { CLIENT_ACCOUNT_STORE, type ClientAccountStore } from '../../../common/contracts/client-account.contract';

/**
 * Splits a full name into firstName/lastName the same way other identity
 * surfaces do (first token → firstName, remainder → lastName). middleName is
 * cleared so the legacy `name` column stays consistent with its components.
 */
function splitName(full: string): { firstName: string; lastName: string | null } {
  const parts = full.trim().split(/\s+/);
  if (parts.length === 1) return { firstName: parts[0], lastName: null };
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
}

@Injectable()
export class UpdateClientProfileHandler {
  constructor(
    private readonly prisma: PrismaService,
    private readonly getMe: GetMeHandler,
    @Inject(CLIENT_ACCOUNT_STORE) private readonly accounts: ClientAccountStore,
    private readonly transactions: TransactionService,
  ) {}

  async execute(clientId: string, dto: UpdateClientProfileDto): Promise<ClientProfile> {
    if (
      dto.name === undefined &&
      dto.phone === undefined &&
      dto.email === undefined &&
      dto.avatarUrl === undefined &&
      dto.preferredLocale === undefined &&
      dto.pushEnabled === undefined
    ) {
      throw new BadRequestException('لا توجد بيانات لتحديثها');
    }

    const client = await this.prisma.client.findFirst({
      where: { id: clientId, deletedAt: null },
    });
    if (!client) {
      throw new NotFoundException('الحساب غير موجود');
    }

    const data: Parameters<ClientAccountStore['updateClientProfile']>[2] = {};

    if (dto.phone !== undefined) {
      // Older app builds send an empty/null phone for clients without one.
      let unchanged = !dto.phone && !client.phone;
      try {
        unchanged ||= normalizePhone(dto.phone ?? '') === normalizePhone(client.phone ?? '');
      } catch {
        // Malformed input is never a way to bypass the verified-change flow.
      }
      if (!unchanged) {
        throw new BadRequestException({
          code: 'phone_change_requires_verification',
          message: 'phone_change_requires_verification',
        });
      }
      // A normalized copy of the current number is ignored, preserving verification.
    }

    if (dto.email !== undefined && dto.email !== client.email) {
      // Policy: email can only be ADDED while the account has none (clients
      // who registered by phone). Changing an existing email requires a
      // verification flow that does not exist yet — reject instead of
      // silently swapping the login identifier.
      if (client.email !== null) {
        throw new BadRequestException('لا يمكن تغيير البريد الإلكتروني بعد تعيينه');
      }
      const emailDuplicate = await this.prisma.client.findFirst({
        where: {
          email: dto.email,
          deletedAt: null,
          NOT: { id: clientId },
        },
      });
      if (emailDuplicate) {
        throw new ConflictException('البريد الإلكتروني مستخدم في حساب آخر');
      }
      data.email = dto.email;
      // The new email has not been verified yet.
      data.emailVerified = null;
    }

    if (dto.name !== undefined) {
      const { firstName, lastName } = splitName(dto.name);
      data.name = dto.name.trim();
      data.firstName = firstName;
      data.middleName = null;
      data.lastName = lastName;
    }

    if (dto.avatarUrl !== undefined) data.avatarUrl = dto.avatarUrl;
    if (dto.preferredLocale !== undefined) data.preferredLocale = dto.preferredLocale;
    if (dto.pushEnabled !== undefined) data.pushEnabled = dto.pushEnabled;

    try {
      await this.transactions.withTransaction(tx => this.accounts.updateClientProfile(tx, clientId, data));
    } catch (error) {
      // Preserve the email TOCTOU conflict behavior; other unique conflicts
      // must not reveal whether a phone belongs to another account.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const target = Array.isArray(error.meta?.target) ? (error.meta.target as string[]) : [];
        if (target.includes('email')) {
          throw new ConflictException('البريد الإلكتروني مستخدم في حساب آخر');
        }
        throw new ConflictException({ code: 'details_unavailable' });
      }
      throw error;
    }

    // Both PATCH routes answer with the same full profile read model.
    return this.getMe.execute(clientId);
  }
}
