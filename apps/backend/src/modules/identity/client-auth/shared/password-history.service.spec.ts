import { BadRequestException } from '@nestjs/common';
import { PasswordHistoryService, PASSWORD_HISTORY_DEPTH } from './password-history.service';
import { PasswordService } from '../../shared/password.service';
import { PgClientAccountStore } from '../../../../modules/people/clients/client-account.store';

import { createPrismaMock } from '../../../../../test/factories';
import { TransactionService } from '../../../../infrastructure/database';

const buildPrisma = () => createPrismaMock({
  passwordHistory: { findMany: [], create: {}, deleteMany: { count: 0 } },
});

describe('PasswordHistoryService', () => {
  const passwords = new PasswordService();

  describe('assertNotReused', () => {
    let historicalHashes: string[];
    beforeAll(async () => {
      historicalHashes = await Promise.all(['Previous1', 'Previous2', 'Previous3', 'Previous4', 'Previous5'].map(value => passwords.hash(value)));
    });
    it('passes when current hash is null and history is empty', async () => {
      const prisma = buildPrisma();
      const svc = new PasswordHistoryService(new TransactionService(prisma as never), passwords, new PgClientAccountStore());
      await expect(
        svc.assertNotReused('c1', 'o1', 'NewPass123', null),
      ).resolves.toBeUndefined();
    });

    it('rejects when new password matches current hash', async () => {
      const prisma = buildPrisma();
      const svc = new PasswordHistoryService(new TransactionService(prisma as never), passwords, new PgClientAccountStore());
      const currentHash = await passwords.hash('OldPass123');
      await expect(
        svc.assertNotReused('c1', 'o1', 'OldPass123', currentHash),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects when new password matches a row in history', async () => {
      const prisma = buildPrisma();
      const reusedHash = await passwords.hash('ReusedPass1');
      prisma.passwordHistory.findMany.mockResolvedValue([
        { passwordHash: await passwords.hash('other') },
        { passwordHash: reusedHash },
      ]);
      const svc = new PasswordHistoryService(new TransactionService(prisma as never), passwords, new PgClientAccountStore());
      await expect(
        svc.assertNotReused('c1', 'o1', 'ReusedPass1', null),
      ).rejects.toThrow(BadRequestException);
    });

    it.each([0, 1, 2, 3, 4])('rejects reuse in historical slot %i', async slot => {
      const prisma = buildPrisma();
      prisma.passwordHistory.findMany.mockResolvedValue(historicalHashes.map(passwordHash => ({ passwordHash })));
      const svc = new PasswordHistoryService(new TransactionService(prisma as never), passwords, new PgClientAccountStore());
      await expect(svc.assertNotReused('c1', 'ignored', `Previous${slot + 1}`, null)).rejects.toThrow('PASSWORD_REUSED');
      expect(prisma.passwordHistory.findMany).toHaveBeenCalledWith({
        where: { clientId: 'c1' }, orderBy: { createdAt: 'desc' }, take: 5, select: { passwordHash: true },
      });
    });

    it('passes when new password does not match current or history', async () => {
      const prisma = buildPrisma();
      const currentHash = await passwords.hash('OldPass123');
      prisma.passwordHistory.findMany.mockResolvedValue([
        { passwordHash: await passwords.hash('older1') },
      ]);
      const svc = new PasswordHistoryService(new TransactionService(prisma as never), passwords, new PgClientAccountStore());
      await expect(
        svc.assertNotReused('c1', 'o1', 'BrandNewPass1', currentHash),
      ).resolves.toBeUndefined();
    });

    it('loads the five scoped hashes through the store and closes its transaction before slow verification', async () => {
      const prisma = buildPrisma();
      let active = false;
      prisma.$transaction.mockImplementation(async callback => {
        active = true;
        try { return await callback(prisma); } finally { active = false; }
      });
      const accounts = new PgClientAccountStore();
      const list = jest.spyOn(accounts, 'listRecentPasswordHashes');
      prisma.passwordHistory.findMany.mockResolvedValue([{ passwordHash: 'older' }]);
      const verify = jest.fn(async () => { expect(active).toBe(false); return false; });
      const svc = new PasswordHistoryService(new TransactionService(prisma as never), { verify } as never, accounts);
      await svc.assertNotReused('c1', 'ignored', 'NewPass1', null);
      expect(list).toHaveBeenCalledWith(prisma, 'c1', 5);
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(verify).toHaveBeenCalledWith('NewPass1', 'older');
    });

    it('queries at most HISTORY_DEPTH rows', async () => {
      const prisma = buildPrisma();
      const svc = new PasswordHistoryService(new TransactionService(prisma as never), passwords, new PgClientAccountStore());
      await svc.assertNotReused('c1', 'o1', 'NewPass', null);
      expect(prisma.passwordHistory.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: PASSWORD_HISTORY_DEPTH }),
      );
    });
  });

  describe('record', () => {
    it('inserts new row and trims beyond HISTORY_DEPTH', async () => {
      const prisma = buildPrisma();
      prisma.passwordHistory.findMany.mockResolvedValue([{ id: 'surplus-1' }, { id: 'surplus-2' }]);
      const svc = new PasswordHistoryService(new TransactionService(prisma as never), passwords, new PgClientAccountStore());
      await svc.record(prisma as never, 'c1', 'o1', 'hash-new');
      expect(prisma.passwordHistory.create).toHaveBeenCalledWith({
        // org scoping moved to RLS / removed in single-tenant migration
        data: { clientId: 'c1', passwordHash: 'hash-new' },
      });
      expect(prisma.passwordHistory.deleteMany).toHaveBeenCalledWith({
        where: { id: { in: ['surplus-1', 'surplus-2'] } },
      });
    });

    it('skips deleteMany when under HISTORY_DEPTH', async () => {
      const prisma = buildPrisma();
      prisma.passwordHistory.findMany.mockResolvedValue([]);
      const svc = new PasswordHistoryService(new TransactionService(prisma as never), passwords, new PgClientAccountStore());
      await svc.record(prisma as never, 'c1', 'o1', 'hash-new');
      expect(prisma.passwordHistory.deleteMany).not.toHaveBeenCalled();
    });
  });
});
