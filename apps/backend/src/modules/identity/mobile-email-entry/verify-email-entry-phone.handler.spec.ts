import { createPrismaMock } from '../../../../test/factories';
import { VerifyEmailEntryPhoneHandler } from './verify-email-entry-phone.handler';
import { PgClientAccountStore } from '../../../modules/people/clients/client-account.store';
describe('VerifyEmailEntryPhoneHandler', () => {
  function fixture(changed = false, missingClient = false) {
    const flow = { id: 'f', state: 'PHONE_PENDING', mode: 'LINK_PHONE', email: 'p@example.test', phone: '+966512345678', phoneChallengeId: 'p', boundUserId: 'u', boundClientId: 'c', identitySnapshot: { version: 1 } };
    const userUpdate = jest.fn();
    const promptAt = new Date('2026-01-02');
    const linkedClient = { id: 'c', email: null as string | null, emailVerified: null as Date | null, pendingEmail: 'future@example.test' as string | null, emailPromptResolvedAt: promptAt as Date | null, tokenVersion: 1, isActive: true, deletedAt: null, userId: 'u', phone: flow.phone, phoneVerified: null, passwordHash: null, loginAttempts: 0, lockoutUntil: null, lastLoginAt: null };
    const clientUpdate = jest.fn(async ({ data }: { data: Record<string, unknown>; select?: { id: true } }) => {
      Object.assign(linkedClient, data);
      return linkedClient;
    });
    const tx = createPrismaMock({
      user: { update: userUpdate },
      client: { update: clientUpdate, findUnique: missingClient ? null : linkedClient },
    }, { $queryRaw: [] });
    const store = { transaction: async (cb: Function) => cb(tx), lockContinuation: async () => flow, checkCode: async () => true, consume: async () => true };
    const identity = { classify: async () => ({ kind: 'link', user: { id: 'u', phone: flow.phone }, client: { id: 'c' } }), snapshot: () => ({ version: changed ? 2 : 1 }) };
    const tokens = { issueTokenPair: jest.fn().mockResolvedValue({ accessToken: 'a', rawRefresh: 'r' }) };
    return { clientUpdate, userUpdate, tokens, linkedClient, promptAt, handler: new VerifyEmailEntryPhoneHandler(store as never, identity as never, tokens as never, new PgClientAccountStore()) };
  }
  it('rejects changed identity before any contact write or refresh session', async () => {
    const f = fixture(true);
    await expect(f.handler.execute({ continuationToken: 't', phoneChallengeId: 'p', code: '123456' })).rejects.toMatchObject({ status: 409 });
    expect(f.tokens.issueTokenPair).not.toHaveBeenCalled();
    expect(f.clientUpdate).not.toHaveBeenCalled();
  });
  it('rejects a missing auth view without issuing a session', async () => {
    const f = fixture(false, true);
    await expect(f.handler.execute({ continuationToken: 't', phoneChallengeId: 'p', code: '123456' })).rejects.toMatchObject({ status: 409 });
    expect(f.tokens.issueTokenPair).not.toHaveBeenCalled();
  });
  it('persists the linked email proof without discarding a different pending email or resolving its prompt', async () => {
    const f = fixture();
    await f.handler.execute({ continuationToken: 't', phoneChallengeId: 'p', code: '123456' });
    expect(f.linkedClient.email).toBe('p@example.test');
    expect(f.linkedClient.emailVerified).toBeInstanceOf(Date);
    expect(f.linkedClient.pendingEmail).toBe('future@example.test');
    expect(f.linkedClient.emailPromptResolvedAt).toEqual(f.promptAt);
  });
  it('synchronizes both email verification anchors and issues a client session atomically', async () => {
    const f = fixture();
    expect(await f.handler.execute({ continuationToken: 't', phoneChallengeId: 'p', code: '123456' })).toMatchObject({ next: 'authenticated', sessionKind: 'client', tokens: { refreshToken: 'r' } });
    expect(f.clientUpdate.mock.calls[0][0].data).toMatchObject({ email: 'p@example.test', emailVerified: expect.any(Date) });
    expect(f.clientUpdate.mock.calls[0][0].select).toEqual({ id: true });
    expect(f.userUpdate.mock.calls[0][0].data).toMatchObject({ emailVerifiedAt: expect.any(Date) });
  });
});
