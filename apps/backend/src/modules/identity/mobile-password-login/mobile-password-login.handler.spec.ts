import { createPrismaMock } from '../../../../test/factories';
import { TransactionService } from '../../../infrastructure/database';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { hash } from 'bcryptjs';
import { MobilePasswordLoginHandler } from './mobile-password-login.handler';
import { ClientLoginHandler } from '../client-auth/client-login.handler';
import { PgClientAccountStore } from '../../people/clients/client-account.store';
import { PasswordService } from '../shared/password.service';

const verified = new Date('2026-01-01');
const matches = (row: any, where: any): boolean => Object.entries(where).every(([key, value]: [string, any]) => {
  if (key === 'OR') return value.some((entry: any) => matches(row, entry));
  if (value && typeof value === 'object' && 'in' in value) return value.in.includes(row[key]);
  if (value && typeof value === 'object' && 'equals' in value) return row[key]?.toLowerCase() === value.equals.toLowerCase();
  return row[key] === value;
});

describe('MobilePasswordLoginHandler', () => {
  let handler: MobilePasswordLoginHandler;
  let clients: any[];
  let users: any[];
  let passwordHash: string;
  let counters: Map<string, number>;
  let issueTokenPair: jest.Mock;
  let employees: any[];
  let staffIssue: jest.Mock;
  let twoFactorRequired: boolean;

  beforeAll(async () => { passwordHash = await hash('CorrectPass123', 4); });
  beforeEach(() => {
    clients = [{ id: 'client-1', userId: 'user-1', email: 'client@example.com', phone: '+966501234567',
      isActive: true, deletedAt: null, emailVerified: verified, phoneVerified: verified, passwordHash,
      tokenVersion: 7, loginAttempts: 0, lockoutUntil: null }];
    users = [{ id: 'user-1', email: 'client@example.com', phone: '+966501234567', role: 'CLIENT',
      isSuperAdmin: false, isActive: true, emailVerifiedAt: verified, phoneVerifiedAt: verified }];
    const prisma = createPrismaMock({
      client: {
        findMany: jest.fn(async ({ where }: any) => clients.filter(row => matches(row, where))),
        findFirst: jest.fn(async ({ where }: any) => clients.find(row => matches(row, where)) ?? null),
        update: jest.fn(async ({ where, data }: any) => {
          const row = clients.find(row => row.id === where.id);
          for (const [key, value] of Object.entries(data) as [string, any][]) {
            if (value !== undefined) row[key] = value && typeof value === 'object' && 'increment' in value ? row[key] + value.increment : value;
          }
          return row;
        }),
      },
      user: {
        findMany: jest.fn(async ({ where }: any) => users.filter(row => matches(row, where))),
        findUnique: jest.fn(async ({ where }: any) => users.find(row => matches(row, where)) ?? null),
        update: jest.fn(async ({ where, data, select }: any) => {
          const row = users.find(row => row.id === where.id);
          for (const [key, value] of Object.entries(data) as [string, any][]) {
            row[key] = value && typeof value === 'object' && 'increment' in value ? (row[key] ?? 0) + value.increment : value;
          }
          return select ? { failedLoginAttempts: row.failedLoginAttempts } : row;
        }),
      },
      employee: { findFirst: jest.fn(async ({ where }: any) => employees.find(row => matches(row, where)) ?? null) },
    });
    counters = new Map();
    employees = [];
    twoFactorRequired = false;
    staffIssue = jest.fn().mockResolvedValue({ accessToken: 'staff-access', refreshToken: 'staff-refresh' });
    const redisClient = {
      multi: () => {
        let counterKey = '';
        const pipeline = { incr: (key: string) => { counterKey = key; return pipeline; },
          expire: () => pipeline, exec: async () => {
            const next = (counters.get(counterKey) ?? 0) + 1;
            counters.set(counterKey, next);
            return [[null, next], [null, 1]];
          } };
        return pipeline;
      },
      expire: async () => 1,
      del: async (key: string) => { counters.delete(key); },
    };
    issueTokenPair = jest.fn().mockResolvedValue({ accessToken: 'client-access', rawRefresh: 'client-refresh', accessMaxAgeMs: 1, refreshMaxAgeMs: 2 });
    const login = new ClientLoginHandler(new TransactionService(prisma as any), { getClient: () => redisClient } as any,
      new PasswordService(), { issueTokenPair } as any, new PgClientAccountStore());
    handler = new MobilePasswordLoginHandler(prisma as any, login,
      { getClient: () => redisClient } as any, new PasswordService(),
      { issueTokenPair: staffIssue } as any, { get: async () => twoFactorRequired } as any);
  });

  it('counts unknown mobile accounts before eligibility rejection', async () => {
    clients = []; users = [];
    await expect(handler.execute({ email: 'unknown@example.com', password: 'WrongPass1' }, '1.2.3.4'))
      .rejects.toThrow('Invalid credentials');
    expect(counters.get('client_login:id:unknown@example.com')).toBe(1);
    expect(counters.get('client_login:ip:1.2.3.4')).toBe(1);
    expect(issueTokenPair).not.toHaveBeenCalled();
  });

  it.each(['unknown', 'eligible', 'unverified'] as const)('rejects %s mobile identity before bcrypt when the shared IP budget is exhausted', async (state) => {
    if (state === 'unknown') { clients = []; users = []; }
    if (state === 'unverified') { clients[0].emailVerified = null; users[0].emailVerifiedAt = null; }
    counters.set('client_login:ip:1.2.3.4', 20);
    const verify = jest.spyOn(PasswordService.prototype, 'verify');
    try {
      await expect(handler.execute({ email: 'client@example.com', password: 'WrongPass1' }, '1.2.3.4'))
        .rejects.toThrow('Invalid credentials');
      expect(verify).not.toHaveBeenCalled();
      expect(counters.get('client_login:ip:1.2.3.4')).toBe(21);
      expect(issueTokenPair).not.toHaveBeenCalled();
    } finally { verify.mockRestore(); }
  });

  it('counts the shared IP budget exactly once for an eligible failed attempt', async () => {
    await expect(handler.execute({ email: 'client@example.com', password: 'WrongPass1' }, '1.2.3.4'))
      .rejects.toThrow('Invalid credentials');
    expect(counters.get('client_login:ip:1.2.3.4')).toBe(1);
    expect(counters.get('client_login:id:client@example.com')).toBe(1);
  });

  it.each([{ email: ' CLIENT@EXAMPLE.COM ' }, { phone: '0501234567' }])('returns only native client tokens for %j', async (identifier) => {
    expect(await handler.execute({ ...identifier, password: 'CorrectPass123' }, '1.2.3.4')).toEqual({
      sessionKind: 'client', tokens: { accessToken: 'client-access', refreshToken: 'client-refresh' },
    });
    expect(issueTokenPair).toHaveBeenCalledWith({ id: 'client-1', email: 'client@example.com', emailVerified: expect.any(Date), tokenVersion: 7 }, { channel: 'mobile' });
    expect(clients[0].lastLoginAt).toBeInstanceOf(Date);
  });

  it('resolves a verified User email when the linked Client has only a phone', async () => {
    clients[0].email = null;
    clients[0].emailVerified = null;
    expect((await handler.execute({ email: 'client@example.com', password: 'CorrectPass123' })).sessionKind).toBe('client');
  });

  it('pads canonical alias exhaustion once without tokens or IP double counting', async () => {
    clients[0].email = null;
    clients[0].emailVerified = null;
    counters.set('client_login:id:+966501234567', 5);
    const verify = jest.spyOn(PasswordService.prototype, 'verify');
    try {
      await expect(handler.execute({ email: 'client@example.com', password: 'CorrectPass123' }, '1.2.3.4')).rejects.toThrow('Invalid credentials');
      expect(verify).toHaveBeenCalledTimes(1);
      expect(counters.get('client_login:id:+966501234567')).toBe(6);
      expect(counters.get('client_login:ip:1.2.3.4')).toBe(1);
      expect(clients[0].loginAttempts).toBe(0);
      expect(issueTokenPair).not.toHaveBeenCalled();
    } finally { verify.mockRestore(); }
  });

  it('allows a verified standalone website client', async () => {
    users = [];
    clients[0].userId = null;
    expect((await handler.execute({ email: 'client@example.com', password: 'CorrectPass123' })).sessionKind).toBe('client');
  });

  it.each([
    ['unknown', () => { clients = []; users = []; }],
    ['missing password', () => { clients[0].passwordHash = null; }],
    ['inactive client', () => { clients[0].isActive = false; }],
    ['deleted client', () => { clients[0].deletedAt = verified; }],
    ['inactive user', () => { users[0].isActive = false; }],
    ['missing linked user', () => { users = []; }],
    ['staff', () => { users[0].role = 'ADMIN'; }],
    ['superadmin', () => { users[0].isSuperAdmin = true; }],
    ['unverified email', () => { clients[0].emailVerified = null; users[0].emailVerifiedAt = null; }],
    ['mismatched phone', () => { users[0].phone = '+966509999999'; }],
    ['mismatched email', () => { clients[0].email = 'other@example.com'; }],
    ['duplicate client', () => { clients.push({ ...clients[0], id: 'client-2' }); }],
    ['duplicate user', () => { users.push({ ...users[0], id: 'user-2' }); }],
    ['unlinked collision', () => { clients[0].userId = null; }],
    ['lockout', () => { clients[0].lockoutUntil = new Date(Date.now() + 60_000); }],
  ] as const)('rejects %s without tokens or account disclosure', async (_name, arrange) => {
    arrange();
    await expect(handler.execute({ email: 'client@example.com', password: 'CorrectPass123' })).rejects.toThrow(new UnauthorizedException('Invalid credentials'));
    expect(issueTokenPair).not.toHaveBeenCalled();
  });

  it('rejects unverified phone ownership', async () => {
    clients[0].phoneVerified = null;
    users[0].phoneVerifiedAt = null;
    await expect(handler.execute({ phone: '+966501234567', password: 'CorrectPass123' })).rejects.toThrow(UnauthorizedException);
    expect(issueTokenPair).not.toHaveBeenCalled();
  });

  it('keeps the existing failed-password lockout and normalizes its counter key', async () => {
    for (let i = 0; i < 4; i++) {
      await expect(handler.execute({ phone: '0501234567', password: 'WrongPass123' }, '1.2.3.4')).rejects.toThrow('Invalid credentials');
    }
    expect(clients[0].loginAttempts).toBe(4);
    expect(clients[0].lockoutUntil.getTime()).toBeGreaterThan(Date.now());
    expect(counters.get('client_login:id:+966501234567')).toBe(4);
    expect(issueTokenPair).not.toHaveBeenCalled();
  });

  it.each(['client_login:id:client@example.com', 'client_login:ip:1.2.3.4'])('preserves rate limit at %s without exposing account state', async (key) => {
    counters.set(key, key.includes(':ip:') ? 20 : 5);
    await expect(handler.execute({ email: 'client@example.com', password: 'CorrectPass123' }, '1.2.3.4')).rejects.toThrow('Invalid credentials');
    expect(issueTokenPair).not.toHaveBeenCalled();
  });

  it.each([{ password: 'CorrectPass123' }, { email: 'client@example.com', phone: '+966501234567', password: 'CorrectPass123' }])('rejects invalid identifier shape', async (dto) => {
    await expect(handler.execute(dto)).rejects.toThrow(BadRequestException);
    expect(issueTokenPair).not.toHaveBeenCalled();
  });

  describe('staff accounts', () => {
    beforeEach(() => {
      clients = [];
      users = [{ id: 'staff-1', email: 'staff@example.com', phone: '+966502222222', role: 'ADMIN', isSuperAdmin: false,
        isActive: true, emailVerifiedAt: verified, phoneVerifiedAt: verified, passwordHash,
        failedLoginAttempts: 0, lockedUntil: null, tokenVersion: 1, customRoleId: null, customRole: null }];
      employees = [{ userId: 'staff-1', isActive: true }];
    });
    const login = (password = 'CorrectPass123') => handler.execute({ email: 'staff@example.com', password }, '1.2.3.4');

    it('issues staff tokens for a linked active employee with a verified contact', async () => {
      expect(await login()).toEqual({ sessionKind: 'staff', tokens: { accessToken: 'staff-access', refreshToken: 'staff-refresh' } });
      expect(staffIssue).toHaveBeenCalledWith(expect.objectContaining({ id: 'staff-1' }), { isSuperAdmin: false }, undefined, 'MOBILE');
      expect(issueTokenPair).not.toHaveBeenCalled();
    });

    it('signs in by verified phone', async () => {
      expect((await handler.execute({ phone: '0502222222', password: 'CorrectPass123' })).sessionKind).toBe('staff');
    });

    it.each([
      ['no employee', () => { employees = []; }],
      ['inactive employee', () => { employees[0].isActive = false; }],
      ['client sharing the contact', () => { clients = [{ id: 'c', userId: null, email: 'staff@example.com', isActive: true, deletedAt: null }]; }],
      ['client linked to the user', () => { clients = [{ id: 'c', userId: 'staff-1', email: 'other@example.com', isActive: true, deletedAt: null }]; }],
      ['wrong password', () => { /* password supplied below */ }],
      ['unverified email', () => { users[0].emailVerifiedAt = null; }],
      ['inactive user', () => { users[0].isActive = false; }],
      ['locked user', () => { users[0].lockedUntil = new Date(Date.now() + 60_000); }],
      ['super-admin with two-factor required', () => { users[0].isSuperAdmin = true; twoFactorRequired = true; }],
    ] as const)('rejects staff: %s', async (name, arrange) => {
      arrange();
      await expect(login(name === 'wrong password' ? 'WrongPass123' : 'CorrectPass123'))
        .rejects.toThrow(new UnauthorizedException('Invalid credentials'));
      expect(staffIssue).not.toHaveBeenCalled();
    });

    it('locks the staff user after repeated wrong passwords', async () => {
      for (let i = 0; i < 5; i++) await expect(login('WrongPass123')).rejects.toThrow('Invalid credentials');
      expect(users[0].lockedUntil.getTime()).toBeGreaterThan(Date.now());
    });
  });
});
