import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { TransactionService } from '../../../../infrastructure/database';
import { PasswordService } from '../../shared/password.service';
import { CLIENT_ACCOUNT_STORE, type ClientAccountStore } from '../../../../common/contracts/client-account.contract';

export const PASSWORD_HISTORY_DEPTH = 5;
const PASSWORD_REUSED_ERROR = 'PASSWORD_REUSED';

@Injectable()
export class PasswordHistoryService {
  constructor(
    private readonly transactions: TransactionService,
    private readonly passwords: PasswordService,
    @Inject(CLIENT_ACCOUNT_STORE) private readonly accounts: ClientAccountStore,
  ) {}

  async assertNotReused(
    clientId: string,
    organizationId: string,
    plainPassword: string,
    currentHash: string | null,
  ): Promise<void> {
    // Materialize the projection, then close the read transaction before bcrypt.
    const history = await this.transactions.withTransaction(tx =>
      this.accounts.listRecentPasswordHashes(tx, clientId, PASSWORD_HISTORY_DEPTH));
    if (currentHash && (await this.passwords.verify(plainPassword, currentHash))) {
      throw new BadRequestException(PASSWORD_REUSED_ERROR);
    }
    for (const hash of history) {
      if (await this.passwords.verify(plainPassword, hash)) {
        throw new BadRequestException(PASSWORD_REUSED_ERROR);
      }
    }
  }

  async record(
    tx: Prisma.TransactionClient,
    clientId: string,
    organizationId: string,
    passwordHash: string,
  ): Promise<void> {
    await this.accounts.recordPasswordHistory(tx, clientId, passwordHash, PASSWORD_HISTORY_DEPTH);
  }
}
