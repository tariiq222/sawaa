import { createPrismaMock } from '../../../../test/factories';
import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { ClientLoginHandler } from './client-login.handler';
import { PrismaService, TransactionService } from '../../../infrastructure/database';
import { RedisService } from '../../../infrastructure/cache/redis.service';
import { PasswordService } from '../shared/password.service';
import { ClientTokenService } from '../shared/client-token.service';
import { CLIENT_ACCOUNT_STORE, type ClientAccountStore } from '../../../common/contracts/client-account.contract';
import { PgClientAccountStore } from '../../../modules/people/clients/client-account.store';

describe('ClientLoginHandler', () => {
  let handler: ClientLoginHandler;

  const storeSpies = {
    findByIdentifier: jest.fn(),
    lockForAuth: jest.fn(),
    createRegisteredClient: jest.fn(),
    setPasswordHash: jest.fn(),
    bumpTokenVersion: jest.fn(),
    recordFailedLogin: jest.fn(),
    clearFailedLogin: jest.fn(),
    markLastLogin: jest.fn(),
    setEmailProof: jest.fn(),
    clearEmailProof: jest.fn(),
    setPendingEmail: jest.fn(),
    setPhoneProof: jest.fn(),
    anonymizeForDeletion: jest.fn(),
    recordPasswordHistory: jest.fn(),
    listRecentPasswordHashes: jest.fn(),
  };
  const store: ClientAccountStore = storeSpies as unknown as ClientAccountStore;

  const mockPrisma = createPrismaMock({
    client: { findFirst: null, update: {} }, clientRefreshToken: { create: {} },
  });

  // The handler now uses an atomic pipeline: multi().incr(key).expire(key, ttl).exec().
  // exec() resolves to [[err, incrResult], [err, expireResult]] (ioredis shape).
  // We queue exec() results in call order (email pipeline first, then ip pipeline).
  const execResults: unknown[] = [];
  const multiIncr = jest.fn();
  const multiExpire = jest.fn();
  const multiExec = jest.fn(() => Promise.resolve(execResults.shift() ?? [[null, 1], [null, 1]]));
  const multiBuilder: { incr: jest.Mock; expire: jest.Mock; exec: jest.Mock } = {
    incr: multiIncr,
    expire: multiExpire,
    exec: multiExec,
  };
  // make incr/expire chainable
  multiIncr.mockReturnValue(multiBuilder);
  multiExpire.mockReturnValue(multiBuilder);

  const mockRedisClient = {
    multi: jest.fn(() => multiBuilder),
    incr: jest.fn(),
    expire: jest.fn(),
    del: jest.fn(),
  };

  /** Queue attempt counts for the next [identifier, ip] multi/exec pipelines. */
  function queueAttempts(identifierCount: number, ipCount: number) {
    execResults.push([[null, identifierCount], [null, 1]]);
    execResults.push([[null, ipCount], [null, 1]]);
  }

  const mockRedis = { getClient: jest.fn(() => mockRedisClient) };
  const mockPasswords = { verify: jest.fn() };
  const mockClientTokens = {
    issueTokenPair: jest.fn().mockResolvedValue({
      accessToken: 'mock-access-token',
      accessMaxAgeMs: 900_000,
      rawRefresh: 'mock-raw-refresh',
      refreshMaxAgeMs: 604_800_000,
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    execResults.length = 0;
    mockPrisma.$transaction.mockImplementation(async callback => callback(mockPrisma));
    mockPasswords.verify.mockReset();
    // Re-establish chainable behavior after clearAllMocks wiped return values.
    multiIncr.mockReturnValue(multiBuilder);
    multiExpire.mockReturnValue(multiBuilder);
    multiExec.mockImplementation(() => Promise.resolve(execResults.shift() ?? [[null, 1], [null, 1]]));
    mockRedisClient.multi.mockImplementation(() => multiBuilder);
    mockClientTokens.issueTokenPair.mockResolvedValue({
      accessToken: 'mock-access-token',
      accessMaxAgeMs: 900_000,
      rawRefresh: 'mock-raw-refresh',
      refreshMaxAgeMs: 604_800_000,
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ClientLoginHandler,
        { provide: CLIENT_ACCOUNT_STORE, useValue: store },
        { provide: PrismaService, useValue: mockPrisma },
        { provide: TransactionService, useValue: new TransactionService(mockPrisma as never) },
        { provide: RedisService, useValue: mockRedis },
        { provide: PasswordService, useValue: mockPasswords },
        { provide: ClientTokenService, useValue: mockClientTokens },
      ],
    }).compile();

    handler = module.get<ClientLoginHandler>(ClientLoginHandler);
  });

  describe('execute', () => {
    it('closes the lookup transaction before dummy hashing and opens no write transaction for unknown credentials', async () => {
      let active = false;
      mockPrisma.$transaction.mockImplementation(async callback => {
        active = true;
        try { return await callback(mockPrisma); } finally { active = false; }
      });
      storeSpies.findByIdentifier.mockResolvedValue(null);
      mockPasswords.verify.mockImplementation(async () => { expect(active).toBe(false); return false; });
      await expect(handler.execute({ email: 'unknown@example.com', password: 'WrongPass1' })).rejects.toThrow(UnauthorizedException);
      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    });

    it.each([null, { passwordHash: null }, { passwordHash: 'hash', isActive: false },
      { passwordHash: 'hash', deletedAt: new Date() },
      { passwordHash: 'hash', lockoutUntil: new Date(Date.now() + 600_000) }])(
      'counts and performs a cost-12 dummy comparison for rejected account %j', async (state) => {
        storeSpies.findByIdentifier.mockResolvedValue(state);
        mockPasswords.verify.mockResolvedValue(true); // Even a dummy match cannot authenticate.
        await expect(handler.execute({ email: 'unknown@example.com', password: 'WrongPass1' }, '1.2.3.4'))
          .rejects.toThrow('Invalid credentials');
        expect(multiExec).toHaveBeenCalledTimes(2);
        expect(multiExec.mock.invocationCallOrder[0]).toBeLessThan(storeSpies.findByIdentifier.mock.invocationCallOrder[0]);
        expect(mockPasswords.verify).toHaveBeenCalledWith('WrongPass1', expect.stringMatching(/^\$2[aby]\$12\$/));
        expect(mockPrisma.client.update).not.toHaveBeenCalled();
        expect(mockClientTokens.issueTokenPair).not.toHaveBeenCalled();
      });

    it.each([[6, 1], [1, 21]])('rejects limits %j before lookup or bcrypt with a generic response', async (identifier, ip) => {
      queueAttempts(identifier, ip);
      await expect(handler.execute({ email: 'unknown@example.com', password: 'WrongPass1' }, '1.2.3.4'))
        .rejects.toThrow('Invalid credentials');
      expect(storeSpies.findByIdentifier).not.toHaveBeenCalled();
      expect(mockPasswords.verify).not.toHaveBeenCalled();
      expect(mockClientTokens.issueTokenPair).not.toHaveBeenCalled();
    });
    it('pins a mobile login lookup to the prevalidated client identity', async () => {
      storeSpies.findByIdentifier.mockResolvedValue(null);
      await expect(handler.execute({ phone: '+966501234567', password: 'SecurePass123' }, '1.2.3.4', 'expected-client')).rejects.toThrow(UnauthorizedException);
      expect(store.findByIdentifier).toHaveBeenCalledWith(expect.anything(), { phone: '+966501234567' }, 'expected-client');
      expect(mockClientTokens.issueTokenPair).not.toHaveBeenCalled();
    });

    it.each([{ isActive: false }, { deletedAt: new Date() }])('rejects a disabled client before token issuance', async (state) => {
      storeSpies.findByIdentifier.mockResolvedValue({ id: 'disabled', passwordHash: 'hash', ...state });
      mockPasswords.verify.mockResolvedValue(true);
      await expect(handler.execute({ email: 'client@example.com', password: 'SecurePass123' })).rejects.toThrow(UnauthorizedException);
      expect(mockClientTokens.issueTokenPair).not.toHaveBeenCalled();
    });

    it('returns tokens on successful login', async () => {
      storeSpies.findByIdentifier.mockResolvedValue({
        id: 'cl-1',
        email: 'test@example.com',
        passwordHash: 'hashed_pw',
        loginAttempts: 0,
        lockoutUntil: null,
        tokenVersion: 0,
      });
      queueAttempts(1, 1);
      mockPasswords.verify.mockResolvedValue(true);
      mockPrisma.client.update.mockResolvedValue({ id: 'cl-1' });

      const result = await handler.execute(
        { email: 'test@example.com', password: 'SecurePass123' },
        '1.2.3.4',
      );

      // Lockout counters are incremented atomically via a multi/incr/expire/exec pipeline.
      expect(mockRedisClient.multi).toHaveBeenCalled();
      expect(multiIncr).toHaveBeenCalledWith('client_login:id:test@example.com');
      expect(multiIncr).toHaveBeenCalledWith('client_login:ip:1.2.3.4');
      expect(multiExpire).toHaveBeenCalledWith('client_login:id:test@example.com', 600);
      expect(multiExpire).toHaveBeenCalledWith('client_login:ip:1.2.3.4', 600);
      expect(multiExec).toHaveBeenCalled();
      // Non-atomic standalone incr must no longer be used.
      expect(mockRedisClient.incr).not.toHaveBeenCalled();

      expect(result.accessToken).toBe('mock-access-token');
      expect(result.refreshToken).toBe('mock-raw-refresh');
      expect(result.clientId).toBe('cl-1');
      expect(mockRedisClient.del).toHaveBeenCalledWith('client_login:id:test@example.com');
      expect(mockRedisClient.del).toHaveBeenCalledWith('client_login:ip:1.2.3.4');
      expect(storeSpies.markLastLogin).toHaveBeenCalledWith(expect.anything(), 'cl-1', expect.any(Date));
      expect(mockClientTokens.issueTokenPair).toHaveBeenCalledWith({
        id: 'cl-1',
        email: 'test@example.com',
        tokenVersion: 0,
      }, { channel: 'web' });
    });

    // P1-7: a password reset bumps Client.tokenVersion. Login must issue a token
    // carrying the *live* version, otherwise the strategy's tokenVersion check
    // rejects every freshly-issued token and locks the client out.
    it('passes the live tokenVersion through to the issued token after a reset (P1-7)', async () => {
      storeSpies.findByIdentifier.mockResolvedValue({
        id: 'cl-reset',
        email: 'reset@example.com',
        passwordHash: 'hashed_pw',
        loginAttempts: 0,
        lockoutUntil: null,
        tokenVersion: 1, // bumped by a prior password reset
      });
      queueAttempts(1, 1);
      mockPasswords.verify.mockResolvedValue(true);
      mockPrisma.client.update.mockResolvedValue({ id: 'cl-reset' });

      await handler.execute(
        { email: 'reset@example.com', password: 'SecurePass123' },
        '1.2.3.4',
      );

      expect(mockClientTokens.issueTokenPair).toHaveBeenCalledWith({
        id: 'cl-reset',
        email: 'reset@example.com',
        tokenVersion: 1,
      }, { channel: 'web' });
    });

    it('throws Unauthorized for non-existent client', async () => {
      storeSpies.findByIdentifier.mockResolvedValue(null);

      await expect(
        handler.execute({ email: 'nobody@example.com', password: 'WrongPass1' }, '1.2.3.4'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('throws Unauthorized for locked account', async () => {
      storeSpies.findByIdentifier.mockResolvedValue({
        id: 'cl-2',
        email: 'locked@example.com',
        passwordHash: 'hashed_pw',
        lockoutUntil: new Date(Date.now() + 10 * 60 * 1000),
      });

      await expect(
        handler.execute({ email: 'locked@example.com', password: 'SecurePass123' }, '1.2.3.4'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('throws Unauthorized for wrong password', async () => {
      storeSpies.findByIdentifier.mockResolvedValue({
        id: 'cl-3',
        email: 'test@example.com',
        passwordHash: 'hashed_pw',
        loginAttempts: 0,
        lockoutUntil: null,
      });
      queueAttempts(2, 1);
      mockPasswords.verify.mockResolvedValue(false);
      mockPrisma.client.update.mockResolvedValue({ id: 'cl-3' });

      await expect(
        handler.execute({ email: 'test@example.com', password: 'WrongPass1' }, '1.2.3.4'),
      ).rejects.toThrow(UnauthorizedException);

      expect(storeSpies.recordFailedLogin).toHaveBeenCalledWith(expect.anything(), 'cl-3', {
        lockoutUntil: undefined,
      });
    });

    it('locks account after 5 failed attempts', async () => {
      storeSpies.findByIdentifier.mockResolvedValue({
        id: 'cl-4',
        email: 'test@example.com',
        passwordHash: 'hashed_pw',
        loginAttempts: 4,
        lockoutUntil: null,
      });
      queueAttempts(5, 1);
      mockPasswords.verify.mockResolvedValue(false);
      mockPrisma.client.update.mockResolvedValue({ id: 'cl-4' });

      await expect(
        handler.execute({ email: 'test@example.com', password: 'WrongPass1' }, '1.2.3.4'),
      ).rejects.toThrow(UnauthorizedException);

      expect(storeSpies.recordFailedLogin).toHaveBeenCalledWith(expect.anything(), 'cl-4', {
        lockoutUntil: expect.any(Date),
      });
    });

    it('throws Unauthorized when per-email rate limit exceeded', async () => {
      storeSpies.findByIdentifier.mockResolvedValue({
        id: 'cl-5',
        email: 'test@example.com',
        passwordHash: 'hashed_pw',
        lockoutUntil: null,
      });
      // email key returns 6 (over limit of 5), IP key returns 1
      queueAttempts(6, 1);

      await expect(
        handler.execute({ email: 'test@example.com', password: 'WrongPass1' }, '1.2.3.4'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('returns an identical error message for unknown-account, wrong-password, and locked paths (no account enumeration)', async () => {
      const messages: string[] = [];

      // 1) unknown account
      mockPrisma.client.findFirst.mockResolvedValueOnce(null);
      messages.push(
        await handler
          .execute({ email: 'nobody@example.com', password: 'WrongPass1' }, '1.2.3.4')
          .catch((e) => e.message),
      );

      // 2) wrong password on an existing account
      mockPrisma.client.findFirst.mockResolvedValueOnce({
        id: 'cl-e1', email: 'real@example.com', passwordHash: 'hashed_pw', loginAttempts: 0, lockoutUntil: null,
      });
      queueAttempts(2, 1);
      mockPasswords.verify.mockResolvedValueOnce(false);
      mockPrisma.client.update.mockResolvedValue({ id: 'cl-e1' });
      messages.push(
        await handler
          .execute({ email: 'real@example.com', password: 'WrongPass1' }, '1.2.3.4')
          .catch((e) => e.message),
      );

      // 3) locked existing account
      mockPrisma.client.findFirst.mockResolvedValueOnce({
        id: 'cl-e2', email: 'real@example.com', passwordHash: 'hashed_pw', lockoutUntil: new Date(Date.now() + 600_000),
      });
      messages.push(
        await handler
          .execute({ email: 'real@example.com', password: 'SecurePass123' }, '1.2.3.4')
          .catch((e) => e.message),
      );

      expect(messages[0]).toBe('Invalid credentials');
      expect(new Set(messages).size).toBe(1);
    });

    it('throws Unauthorized when per-IP rate limit exceeded', async () => {
      mockPrisma.client.findFirst.mockResolvedValue({
        id: 'cl-6',
        email: 'test@example.com',
        passwordHash: 'hashed_pw',
        lockoutUntil: null,
      });
      // email key returns 1 (fine), IP key returns 21 (over limit of 20)
      queueAttempts(1, 21);

      await expect(
        handler.execute({ email: 'test@example.com', password: 'WrongPass1' }, '5.5.5.5'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('uses an atomic multi/incr/expire/exec pipeline for both email and ip keys', async () => {
      mockPrisma.client.findFirst.mockResolvedValue({
        id: 'cl-7',
        email: 'test@example.com',
        passwordHash: 'hashed_pw',
        loginAttempts: 0,
        lockoutUntil: null,
      });
      queueAttempts(1, 1);
      mockPasswords.verify.mockResolvedValue(true);
      mockPrisma.client.update.mockResolvedValue({ id: 'cl-7' });

      await handler.execute({ email: 'test@example.com', password: 'SecurePass123' }, '9.9.9.9');

      // multi() opened once per key (email + ip).
      expect(mockRedisClient.multi).toHaveBeenCalledTimes(2);
      // Each pipeline chains incr then expire then exec.
      expect(multiIncr).toHaveBeenCalledWith('client_login:id:test@example.com');
      expect(multiIncr).toHaveBeenCalledWith('client_login:ip:9.9.9.9');
      expect(multiExpire).toHaveBeenCalledWith('client_login:id:test@example.com', 600);
      expect(multiExpire).toHaveBeenCalledWith('client_login:ip:9.9.9.9', 600);
      expect(multiExec).toHaveBeenCalledTimes(2);
      // The old non-atomic standalone INCR is gone.
      expect(mockRedisClient.incr).not.toHaveBeenCalled();
    });

    it('returns tokens on successful phone login and rate-limits on the phone identifier', async () => {
      storeSpies.findByIdentifier.mockResolvedValue({
        id: 'cl-p1',
        email: null,
        phone: '+966501234567',
        passwordHash: 'hashed_pw',
        loginAttempts: 0,
        lockoutUntil: null,
        tokenVersion: 0,
      });
      queueAttempts(1, 1);
      mockPasswords.verify.mockResolvedValue(true);
      mockPrisma.client.update.mockResolvedValue({ id: 'cl-p1' });

      const result = await handler.execute(
        { phone: '+966501234567', password: 'SecurePass123' },
        '1.2.3.4',
      );

      expect(store.findByIdentifier).toHaveBeenCalledWith(expect.anything(), { phone: '+966501234567' }, undefined);
      expect(multiIncr).toHaveBeenCalledWith('client_login:id:+966501234567');
      expect(result.accessToken).toBe('mock-access-token');
      expect(result.clientId).toBe('cl-p1');
      expect(mockRedisClient.del).toHaveBeenCalledWith('client_login:id:+966501234567');
      // Token pair still issued with the (null) email — service accepts string | null.
      expect(mockClientTokens.issueTokenPair).toHaveBeenCalledWith({ id: 'cl-p1', email: null, tokenVersion: 0 }, { channel: 'web' });
    });

    it('throws constant Invalid credentials for unknown phone', async () => {
      storeSpies.findByIdentifier.mockResolvedValue(null);

      const err = await handler
        .execute({ phone: '+966509999999', password: 'WrongPass1' }, '1.2.3.4')
        .catch((e) => e);
      expect(err).toBeInstanceOf(UnauthorizedException);
      expect(err.message).toBe('Invalid credentials');
    });

    it('throws constant Invalid credentials for wrong password on phone login and increments lockout counters', async () => {
      storeSpies.findByIdentifier.mockResolvedValue({
        id: 'cl-p2',
        email: null,
        phone: '+966501234567',
        passwordHash: 'hashed_pw',
        loginAttempts: 0,
        lockoutUntil: null,
      });
      queueAttempts(2, 1);
      mockPasswords.verify.mockResolvedValue(false);
      mockPrisma.client.update.mockResolvedValue({ id: 'cl-p2' });

      const err = await handler
        .execute({ phone: '+966501234567', password: 'WrongPass1' }, '1.2.3.4')
        .catch((e) => e);
      expect(err).toBeInstanceOf(UnauthorizedException);
      expect(err.message).toBe('Invalid credentials');
      expect(storeSpies.recordFailedLogin).toHaveBeenCalledWith(expect.anything(), 'cl-p2', {
        lockoutUntil: undefined,
      });
    });

    it('rejects a request providing both email and phone before any lookup', async () => {
      await expect(
        handler.execute(
          { email: 'a@b.com', phone: '+966501234567', password: 'SecurePass123' },
          '1.2.3.4',
        ),
      ).rejects.toThrow(BadRequestException);
      expect(storeSpies.findByIdentifier).not.toHaveBeenCalled();
    });

    it('rejects a request providing neither email nor phone before any lookup', async () => {
      await expect(
        handler.execute({ password: 'SecurePass123' }, '1.2.3.4'),
      ).rejects.toThrow(BadRequestException);
      expect(storeSpies.findByIdentifier).not.toHaveBeenCalled();
    });
  });
});
