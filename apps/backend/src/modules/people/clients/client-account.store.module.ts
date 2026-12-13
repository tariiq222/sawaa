import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../../infrastructure/database';
import { CLIENT_ACCOUNT_STORE } from '../../../common/contracts/client-account.contract';
import { PgClientAccountStore } from './client-account.store';

/**
 * Standalone provider module for the `people`-owned client account store
 * (ADR-002, MNT-19.2).
 *
 * Identity imports this module directly instead of the whole `PeopleModule`.
 * This module depends on infrastructure and the neutral contract only, so
 * identity does not need to import the full people module. PeopleModule
 * imports and re-exports this module rather than registering another store;
 * both paths resolve the same provider and preserve the public token.
 */
@Module({
  imports: [DatabaseModule],
  providers: [PgClientAccountStore, {
    provide: CLIENT_ACCOUNT_STORE,
    useExisting: PgClientAccountStore,
  }],
  exports: [CLIENT_ACCOUNT_STORE],
})
export class ClientAccountStoreModule {}
