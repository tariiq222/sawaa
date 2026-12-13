/** Recovery stage 03: persistence regressions. Requires a disposable migrated DB. */
import { INestApplication } from '@nestjs/common';
import { OtpChannel, OtpPurpose, type Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { createRealE2eApp } from '../../helpers/create-real-e2e-app';
import { PrismaService, TransactionService } from '../../../src/infrastructure/database';
import { ClientAccountStoreModule } from '../../../src/modules/people/clients/client-account.store.module';
import { CLIENT_ACCOUNT_STORE, type ClientAccountStore } from '../../../src/common/contracts/client-account.contract';
import { ResetPasswordHandler } from '../../../src/modules/identity/client-auth/reset-password/reset-password.handler';
import { ClientRefreshHandler } from '../../../src/modules/identity/client-auth/client-refresh.handler';
import { ClientLoginHandler } from '../../../src/modules/identity/client-auth/client-login.handler';
import { PasswordHistoryService } from '../../../src/modules/identity/client-auth/shared/password-history.service';
import { PasswordService } from '../../../src/modules/identity/shared/password.service';
import { ClientTokenService } from '../../../src/modules/identity/shared/client-token.service';
import { OtpSessionService } from '../../../src/modules/identity/otp/otp-session.service';

const describeReal = process.env.REAL_E2E_DATABASE_URL ? describe : describe.skip;
const deferred = () => {
  let resolve!: () => void;
  const promise = new Promise<void>(done => { resolve = done; });
  return { promise, resolve };
};

describeReal('Client account state recovery — real Postgres', () => {
  jest.setTimeout(60_000);
  let app: INestApplication;
  let prisma: PrismaService;
  let accounts: ClientAccountStore;
  let transactions: TransactionService;
  const clientIds: string[] = [];
  const sessionJtis: string[] = [];
  const verifiedAt = new Date('2026-01-01');
  const promptAt = new Date('2026-01-02');

  beforeAll(async () => {
    ({ app, prisma } = await createRealE2eApp());
    accounts = app.get<ClientAccountStore>(CLIENT_ACCOUNT_STORE);
    transactions = app.get(TransactionService);
  });
  afterEach(() => { jest.restoreAllMocks(); });
  afterAll(async () => {
    if (prisma) {
      await prisma.clientRefreshToken.deleteMany({ where: { clientId: { in: clientIds } } });
      await prisma.passwordHistory.deleteMany({ where: { clientId: { in: clientIds } } });
      await prisma.clientEmailChallenge.deleteMany({ where: { clientId: { in: clientIds } } });
      await prisma.usedOtpSession.deleteMany({ where: { jti: { in: sessionJtis } } });
      await prisma.client.deleteMany({ where: { id: { in: clientIds } } });
    }
    if (app) await app.close();
  });

  it('uses one account-store provider across people and identity module imports', () => {
    expect(app.get<ClientAccountStore>(CLIENT_ACCOUNT_STORE)).toBe(
      app.select(ClientAccountStoreModule).get<ClientAccountStore>(CLIENT_ACCOUNT_STORE, { strict: true }));
  });

  async function fixture() {
    const suffix = randomUUID();
    const passwordHash = await app.get(PasswordService).hash('OldPassword123');
    const client = await prisma.client.create({ data: {
      name: 'Account recovery fixture', email: `state-${suffix}@sawaa.test`,
      pendingEmail: `pending-${suffix}@sawaa.test`, emailVerified: verifiedAt,
      emailPromptResolvedAt: promptAt, passwordHash, loginAttempts: 2,
      phone: `+9665${randomUUID().replace(/\D/g, '').padEnd(8, '0').slice(0, 8)}`,
      phoneVerified: verifiedAt,
    } });
    clientIds.push(client.id);
    const challenge = await prisma.clientEmailChallenge.create({ data: {
      clientId: client.id, email: client.pendingEmail!, codeHash: 'test-only-unused-hash',
      expiresAt: new Date(Date.now() + 600_000),
    } });
    const pair = await app.get(ClientTokenService).issueTokenPair(client, { channel: 'web' });
    return { client, challenge, pair };
  }
  async function resetProof(client: { email: string | null; phone: string | null }, channel: OtpChannel = OtpChannel.EMAIL) {
    const service = app.get(OtpSessionService);
    const sessionToken = await service.signSession({ organizationId: null,
      purpose: OtpPurpose.CLIENT_PASSWORD_RESET, channel,
      identifier: (channel === OtpChannel.EMAIL ? client.email : client.phone)!,
    });
    const jti = service.verifySession(sessionToken)!.jti;
    sessionJtis.push(jti);
    return { dto: { sessionToken, newPassword: 'NewPassword123' }, jti };
  }

  it('preserves both concurrent increments after both callers read 2, preserves locks, and clears only explicitly', async () => {
    const { client } = await fixture();
    let reads = 0;
    const bothRead = deferred();
    const fail = () => transactions.withTransaction(async tx => {
      const before = await accounts.findByIdentifier(tx, { email: client.email! });
      expect(before?.loginAttempts).toBe(2);
      if (++reads === 2) bothRead.resolve();
      await bothRead.promise;
      await accounts.recordFailedLogin(tx, client.id, {});
    });
    await Promise.all([fail(), fail()]);
    expect((await prisma.client.findUniqueOrThrow({ where: { id: client.id } })).loginAttempts).toBe(4);
    const lockoutUntil = new Date(Date.now() + 600_000);
    await prisma.client.update({ where: { id: client.id }, data: { lockoutUntil } });
    await transactions.withTransaction(tx => accounts.recordFailedLogin(tx, client.id, {}));
    expect(await prisma.client.findUniqueOrThrow({ where: { id: client.id } })).toMatchObject({ loginAttempts: 5, lockoutUntil });
    await transactions.withTransaction(tx => accounts.clearFailedLogin(tx, client.id));
    expect(await prisma.client.findUniqueOrThrow({ where: { id: client.id } })).toMatchObject({ loginAttempts: 0, lockoutUntil: null });
  });

  it('successful login clears expired lock and failed count and keeps the normal session shape', async () => {
    const { client } = await fixture();
    await prisma.client.update({ where: { id: client.id }, data: { lockoutUntil: new Date('2020-01-01') } });
    const result = await app.get(ClientLoginHandler).execute({ email: client.email!, password: 'OldPassword123' }, `test-${randomUUID()}`);
    expect(result.clientId).toBe(client.id);
    expect(await prisma.client.findUniqueOrThrow({ where: { id: client.id } })).toMatchObject({ loginAttempts: 0, lockoutUntil: null });
  });

  it('email reset commits only current proof, leaving the pending address, prompt and challenge unchanged', async () => {
    const { client, challenge } = await fixture();
    const { dto, jti } = await resetProof(client);
    await app.get(ResetPasswordHandler).execute(dto);
    const after = await prisma.client.findUniqueOrThrow({ where: { id: client.id } });
    expect(after).toMatchObject({ email: client.email, pendingEmail: client.pendingEmail,
      emailPromptResolvedAt: promptAt, tokenVersion: 1, phoneVerified: verifiedAt, loginAttempts: 0 });
    expect(after.emailVerified!.getTime()).toBeGreaterThan(verifiedAt.getTime());
    expect(await prisma.clientEmailChallenge.findUniqueOrThrow({ where: { id: challenge.id } })).toEqual(challenge);
    expect(await prisma.usedOtpSession.count({ where: { jti } })).toBe(1);
    expect(await prisma.passwordHistory.count({ where: { clientId: client.id } })).toBe(1);
    expect(await prisma.clientRefreshToken.count({ where: { clientId: client.id, revokedAt: null } })).toBe(0);
    await expect(app.get(ResetPasswordHandler).execute(dto)).rejects.toThrow();
    expect((await prisma.client.findUniqueOrThrow({ where: { id: client.id } })).tokenVersion).toBe(1);
  });

  it.each(['setPasswordHash', 'bumpTokenVersion', 'markCurrentEmailVerified', 'clearFailedLogin'] as const)(
    'rolls back every persisted change if %s fails after its write', async method => {
      const { client, challenge, pair } = await fixture();
      const { dto, jti } = await resetProof(client);
      const original = accounts[method].bind(accounts) as (...args: unknown[]) => Promise<unknown>;
      const spy = jest.spyOn(accounts, method).mockImplementationOnce((async (...args: unknown[]) => {
        await original(...args);
        throw new Error('injected account write failure');
      }) as never);
      await expect(app.get(ResetPasswordHandler).execute(dto)).rejects.toThrow('injected account write failure');
      spy.mockRestore();
      expect(await prisma.client.findUniqueOrThrow({ where: { id: client.id } })).toEqual(client);
      expect(await prisma.clientEmailChallenge.findUniqueOrThrow({ where: { id: challenge.id } })).toEqual(challenge);
      expect(await prisma.usedOtpSession.count({ where: { jti } })).toBe(0);
      expect(await prisma.passwordHistory.count({ where: { clientId: client.id } })).toBe(0);
      expect(await prisma.clientRefreshToken.count({ where: { clientId: client.id, revokedAt: null } })).toBe(1);
      await expect(app.get(ClientRefreshHandler).execute(pair.rawRefresh)).resolves.toMatchObject({ clientId: client.id });
    });

  it('rolls back the OTP, password history and refresh revocation when the final transaction fails', async () => {
    const { client } = await fixture();
    const { dto, jti } = await resetProof(client);
    const original = transactions.withTransaction.bind(transactions);
    // Password-history read closes first; inject only after the reset write transaction completes its callback.
    const spy = jest.spyOn(transactions, 'withTransaction').mockImplementation(async <T>(
      callback: (tx: Prisma.TransactionClient) => Promise<T>,
      options?: Parameters<TransactionService['withTransaction']>[1],
    ): Promise<T> => original(async tx => {
        const result = await callback(tx);
        const consumed = await tx.usedOtpSession.count({ where: { jti } });
        if (consumed) throw new Error('injected final write failure');
        return result;
      }, options));
    await expect(app.get(ResetPasswordHandler).execute(dto)).rejects.toThrow('injected final write failure');
    spy.mockRestore();
    expect(await prisma.client.findUniqueOrThrow({ where: { id: client.id } })).toEqual(client);
    expect(await prisma.usedOtpSession.count({ where: { jti } })).toBe(0);
    expect(await prisma.passwordHistory.count({ where: { clientId: client.id } })).toBe(0);
    expect(await prisma.clientRefreshToken.count({ where: { clientId: client.id, revokedAt: null } })).toBe(1);
    await expect(app.get(ResetPasswordHandler).execute(dto)).resolves.toBeUndefined();
  });

  it('rolls back all earlier writes if password-history recording fails after insertion', async () => {
    const { client } = await fixture();
    const { dto, jti } = await resetProof(client);
    const history = app.get(PasswordHistoryService);
    const original = history.record.bind(history);
    jest.spyOn(history, 'record').mockImplementationOnce(async (...args) => {
      await original(...args);
      throw new Error('injected history write failure');
    });
    await expect(app.get(ResetPasswordHandler).execute(dto)).rejects.toThrow('injected history write failure');
    expect(await prisma.client.findUniqueOrThrow({ where: { id: client.id } })).toEqual(client);
    expect(await prisma.usedOtpSession.count({ where: { jti } })).toBe(0);
    expect(await prisma.passwordHistory.count({ where: { clientId: client.id } })).toBe(0);
    expect(await prisma.clientRefreshToken.count({ where: { clientId: client.id, revokedAt: null } })).toBe(1);
  });

  it('history reads and trimming stay scoped to the requested client and newest five', async () => {
    const { client } = await fixture();
    const { client: other } = await fixture();
    await prisma.passwordHistory.createMany({ data: [
      ...Array.from({ length: 7 }, (_, i) => ({ clientId: client.id, passwordHash: `hash-${i}`,
        createdAt: new Date(`2026-01-0${i + 1}`) })),
      { clientId: other.id, passwordHash: 'other-client-hash', createdAt: new Date('2026-01-08') },
    ] });
    expect(await transactions.withTransaction(tx => accounts.listRecentPasswordHashes(tx, client.id, 5)))
      .toEqual(['hash-6', 'hash-5', 'hash-4', 'hash-3', 'hash-2']);
    await transactions.withTransaction(tx => accounts.recordPasswordHistory(tx, client.id, 'newest-hash', 5));
    expect(await transactions.withTransaction(tx => accounts.listRecentPasswordHashes(tx, client.id, 5)))
      .toEqual(['newest-hash', 'hash-6', 'hash-5', 'hash-4', 'hash-3']);
    expect(await prisma.passwordHistory.count({ where: { clientId: client.id } })).toBe(5);
    expect(await prisma.passwordHistory.findMany({ where: { clientId: other.id }, select: { passwordHash: true } }))
      .toEqual([{ passwordHash: 'other-client-hash' }]);
  });

  it('reset revokes the replacement credential when refresh commits first', async () => {
    const { client, pair } = await fixture();
    const rotated = await app.get(ClientRefreshHandler).execute(pair.rawRefresh);
    const { dto } = await resetProof(client);
    await app.get(ResetPasswordHandler).execute(dto);
    await expect(app.get(ClientRefreshHandler).execute(rotated.refreshToken)).rejects.toThrow();
    expect(await prisma.clientRefreshToken.count({ where: { clientId: client.id, revokedAt: null } })).toBe(0);
  });

  it('a reset holding the client lock defeats a concurrent refresh without leaving a new live token', async () => {
    const { client, pair } = await fixture();
    const { dto } = await resetProof(client);
    const resetLocked = deferred(), releaseReset = deferred(), refreshWaiting = deferred();
    const clear = accounts.clearFailedLogin.bind(accounts);
    jest.spyOn(accounts, 'clearFailedLogin').mockImplementationOnce(async (...args) => {
      resetLocked.resolve(); await releaseReset.promise; await clear(...args);
    });
    const lock = accounts.lockForAuth.bind(accounts);
    let locks = 0;
    jest.spyOn(accounts, 'lockForAuth').mockImplementation(async (...args) => {
      if (++locks === 2) refreshWaiting.resolve();
      return lock(...args);
    });
    const reset = app.get(ResetPasswordHandler).execute(dto).then(
      () => ({ ok: true as const }), error => ({ ok: false as const, error }));
    let refresh: Promise<{ ok: boolean }> | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let barrierError: unknown;
    try {
      const deadline = new Promise<never>((_, reject) => {
        timeout = setTimeout(() => reject(new Error('reset/refresh did not reach the expected client lock')), 4_000);
      });
      await Promise.race([resetLocked.promise, deadline]);
      refresh = app.get(ClientRefreshHandler).execute(pair.rawRefresh).then(
        () => ({ ok: true }), () => ({ ok: false }));
      await Promise.race([refreshWaiting.promise, deadline]);
    } catch (error) {
      barrierError = error;
    } finally {
      if (timeout) clearTimeout(timeout);
      releaseReset.resolve();
    }
    // Drain both handlers before restoring spies or cleaning database fixtures,
    // including when a barrier failed, so no transaction outlives this test.
    const resetResult = await reset;
    const refreshResult = refresh ? await refresh : undefined;
    if (barrierError) throw barrierError;
    if (!resetResult.ok) throw resetResult.error;
    expect(refreshResult?.ok).toBe(false);
    expect(await prisma.clientRefreshToken.count({ where: { clientId: client.id, revokedAt: null } })).toBe(0);
    expect((await prisma.client.findUniqueOrThrow({ where: { id: client.id } })).tokenVersion).toBe(1);
  });

  it('phone reset stamps only phone proof and preserves both email states', async () => {
    const { client } = await fixture();
    const { dto } = await resetProof(client, OtpChannel.SMS);
    await app.get(ResetPasswordHandler).execute(dto);
    const after = await prisma.client.findUniqueOrThrow({ where: { id: client.id } });
    expect(after).toMatchObject({ phone: client.phone, emailVerified: verifiedAt,
      email: client.email, pendingEmail: client.pendingEmail, emailPromptResolvedAt: promptAt, tokenVersion: 1 });
    expect(after.phoneVerified!.getTime()).toBeGreaterThan(verifiedAt.getTime());
  });

  it('a closed account cannot consume the reset proof or change persisted credentials', async () => {
    const { client } = await fixture();
    const { dto, jti } = await resetProof(client);
    const closed = await prisma.client.update({ where: { id: client.id }, data: { deletedAt: new Date(), isActive: false } });
    await expect(app.get(ResetPasswordHandler).execute(dto)).rejects.toThrow();
    expect(await prisma.client.findUniqueOrThrow({ where: { id: client.id } })).toEqual(closed);
    expect(await prisma.usedOtpSession.count({ where: { jti } })).toBe(0);
  });
});
