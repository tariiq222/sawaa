import { Inject, Injectable, UnauthorizedException, BadRequestException, Logger } from '@nestjs/common';
import { Request } from 'express';
import { PrismaService, TransactionService } from '../../../infrastructure/database';
import { OtpSessionService } from '../otp/otp-session.service';
import { ClientTokenService } from '../shared/client-token.service';
import { PasswordService } from '../shared/password.service';
import { RegisterDto } from './register.dto';
import { OtpPurpose, OtpChannel } from '@prisma/client';
import { maskIdentifier } from '../../../common/helpers/mask-pii.helper';
import { PRIVACY_POLICY_VERSION } from './consent.constants';
import { CLIENT_ACCOUNT_STORE, type ClientAccountStore } from '../../../common/contracts/client-account.contract';

@Injectable()
export class RegisterHandler {
  private readonly logger = new Logger(RegisterHandler.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly otpSession: OtpSessionService,
    private readonly clientTokens: ClientTokenService,
    private readonly passwords: PasswordService,
    @Inject(CLIENT_ACCOUNT_STORE) private readonly accounts: ClientAccountStore,
    private readonly transactions: TransactionService,
  ) {}

  async execute(dto: RegisterDto, rawRequest: Request) {
    const authHeader = rawRequest.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing OTP session token');
    }

    const token = authHeader.slice(7);
    const payload = this.otpSession.verifySession(token);

    if (!payload) {
      throw new UnauthorizedException('Invalid or expired OTP session');
    }

    if (payload.purpose !== OtpPurpose.CLIENT_LOGIN) {
      throw new UnauthorizedException('OTP session purpose mismatch');
    }

    const isEmailChannel = payload.channel === OtpChannel.EMAIL;
    const identifier = payload.identifier;

    const passwordHash = await this.passwords.hash(dto.password);

    // PDPL: registering via the website implies acceptance of the linked
    // privacy policy + terms. Record consent against the current policy version.
    const consentedAt = new Date();

    const existing = isEmailChannel
      ? await this.prisma.client.findFirst({ where: { email: identifier } })
      : await this.prisma.client.findFirst({ where: { phone: identifier } });

    let clientId: string;
    let tokenVersion: number;

    if (existing) {
      if (existing.passwordHash) {
        throw new BadRequestException('Account already has a password. Please log in instead.');
      }

      const updated = await this.transactions.withTransaction(tx => this.accounts.claimGuestClient(tx, existing.id, {
        passwordHash,
        emailVerified: isEmailChannel ? new Date() : existing.emailVerified,
        phoneVerified: !isEmailChannel ? new Date() : existing.phoneVerified,
        name: dto.name ?? existing.name,
        consentedAt,
        consentVersion: PRIVACY_POLICY_VERSION,
      }));
      clientId = updated.id;
      tokenVersion = updated.tokenVersion;
      this.logger.log(`Guest-to-account merge: client ${clientId} (${maskIdentifier(identifier)})`);
    } else {
      const created = await this.transactions.withTransaction(tx => this.accounts.createRegisteredClient(tx, {
        email: isEmailChannel ? identifier : null,
        phone: !isEmailChannel ? identifier : null,
        name: dto.name ?? identifier,
        passwordHash,
        emailVerified: isEmailChannel ? new Date() : null,
        phoneVerified: !isEmailChannel ? new Date() : null,
        consentedAt,
        consentVersion: PRIVACY_POLICY_VERSION,
      }));
      clientId = created.id;
      tokenVersion = created.tokenVersion;
      this.logger.log(`New client registration: ${clientId} (${maskIdentifier(identifier)})`);
    }

    // P1-7: pass the live tokenVersion so the issued token survives the
    // strategy's tokenVersion check (e.g. after a guest-to-account merge whose
    // row may already carry a bumped version).
    const tokens = await this.clientTokens.issueTokenPair({
      id: clientId,
      email: isEmailChannel ? identifier : null,
      // Registering by email proves that address with the OTP just consumed.
      emailVerified: isEmailChannel ? new Date() : null,
      tokenVersion,
    }, { channel: 'web' });

    return {
      accessToken: tokens.accessToken,
      accessMaxAgeMs: tokens.accessMaxAgeMs,
      refreshToken: tokens.rawRefresh,
      refreshMaxAgeMs: tokens.refreshMaxAgeMs,
      clientId,
    };
  }
}
