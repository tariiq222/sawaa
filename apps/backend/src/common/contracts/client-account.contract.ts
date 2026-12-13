import type { Prisma } from '@prisma/client';

/**
 * Injection token for the `Client` account store (MNT-19.1, ADR-002).
 *
 * The contract lives in `common` on purpose: importing a *file* from
 * `modules/people` counts as a module→module edge in the boundary ratchet,
 * while importing this neutral contract does not. The contract must never
 * import from `src/modules/**` or it would create a reverse-layer edge.
 */
export const CLIENT_ACCOUNT_STORE = Symbol('CLIENT_ACCOUNT_STORE');

/**
 * Explicit projection of the authentication-relevant columns on `Client`.
 *
 * Deliberately NOT the full Prisma row: profile, medical and consent fields
 * stay in `people`'s own serializers. The password hash stays internal to
 * login / reset flows; pending email and prompt state are deliberately omitted.
 */
export interface ClientAuthView {
  id: string;
  userId: string | null;
  email: string | null;
  emailVerified: Date | null;
  phone: string | null;
  phoneVerified: Date | null;
  passwordHash: string | null;
  tokenVersion: number;
  isActive: boolean;
  deletedAt: Date | null;
  loginAttempts: number;
  lockoutUntil: Date | null;
  lastLoginAt: Date | null;
}

/** Named fields only — callers can never pass an arbitrary `ClientUpdateInput`. */
export interface NewRegisteredClient {
  /** Set when the client row is linked to an existing `User` login identity. */
  userId?: string;
  email: string | null;
  phone: string | null;
  name: string;
  /** Component names; `name` stays the synced single-string field. */
  firstName?: string;
  lastName?: string;
  /** Null for passwordless mobile sign-up; required by password registration. */
  passwordHash: string | null;
  emailVerified: Date | null;
  phoneVerified: Date | null;
  consentedAt: Date | null;
  consentVersion: string | null;
  /** ClientSource at creation; defaults to the schema default when omitted. */
  source?: 'ONLINE';
  /** Pre-proven pending email captured at sign-up (never login-grade). */
  pendingEmail?: string | null;
  /** First login stamp written on creation (mobile sign-up). */
  firstLoginAt?: Date;
}

/**
 * The single write/read seam for `Client` authentication state.
 *
 * Every method takes the caller's `Prisma.TransactionClient`. The store never
 * opens its own transaction and never uses `PrismaService`, so the caller keeps
 * transaction ownership, lock ordering and serializable-retry semantics.
 */
export interface ClientAccountStore {
  /** Find by exactly one identifier. Unknown/deleted rows are returned as null. */
  findByIdentifier(
    tx: Prisma.TransactionClient,
    by: { email: string } | { phone: string },
    expectedClientId?: string,
  ): Promise<ClientAuthView | null>;

  /** `SELECT ... FOR UPDATE` on the client row, then read it back. */
  lockForAuth(
    tx: Prisma.TransactionClient,
    clientId: string,
  ): Promise<ClientAuthView | null>;

  /** Create a fully-registered client row (register / mobile account creation). */
  createRegisteredClient(
    tx: Prisma.TransactionClient,
    input: NewRegisteredClient,
  ): Promise<ClientAuthView>;

  setPasswordHash(
    tx: Prisma.TransactionClient,
    clientId: string,
    hash: string,
  ): Promise<void>;

  /** Increments `tokenVersion` and returns the new value. */
  bumpTokenVersion(
    tx: Prisma.TransactionClient,
    clientId: string,
  ): Promise<number>;

  /**
   * Records a failed login. `lockoutUntil` is set only when the caller decides
   * a lockout is due; omitting it leaves the current value untouched.
   */
  recordFailedLogin(
    tx: Prisma.TransactionClient,
    clientId: string,
    next: { lockoutUntil?: Date },
  ): Promise<void>;

  clearFailedLogin(
    tx: Prisma.TransactionClient,
    clientId: string,
  ): Promise<void>;

  markLastLogin(
    tx: Prisma.TransactionClient,
    clientId: string,
    at: Date,
  ): Promise<void>;

  /** Refreshes proof of the current address without changing pending email state. */
  markCurrentEmailVerified(
    tx: Prisma.TransactionClient,
    clientId: string,
    verifiedAt: Date,
  ): Promise<void>;

  /** Sets the linked identity's proven email without resolving a pending email change. */
  setLinkedEmailProof(
    tx: Prisma.TransactionClient,
    clientId: string,
    next: { email: string; verifiedAt: Date },
  ): Promise<void>;

  /** Promotes a newly verified address and resolves its pending-email prompt. */
  setEmailProof(
    tx: Prisma.TransactionClient,
    clientId: string,
    next: { email: string; verifiedAt: Date },
  ): Promise<void>;

  /**
   * The client declined to keep an unverified email: the address is dropped,
   * any pending value cleared, and the prompt marked resolved.
   */
  declineEmailProof(
    tx: Prisma.TransactionClient,
    clientId: string,
    at: Date,
  ): Promise<void>;

  /**
   * Release an address still held unverified by another client row, so the
   * verifying owner can claim it. The write is conditional (deletedAt null,
   * emailVerified null, case-insensitive same address) and re-evaluated under
   * the caller's row lock; returns whether this holder was released.
   */
  releaseUnverifiedEmail(
    tx: Prisma.TransactionClient,
    holderClientId: string,
    address: string,
  ): Promise<boolean>;

  clearEmailProof(
    tx: Prisma.TransactionClient,
    clientId: string,
  ): Promise<void>;

  setPendingEmail(
    tx: Prisma.TransactionClient,
    clientId: string,
    pending: string | null,
  ): Promise<void>;

  setPhoneProof(
    tx: Prisma.TransactionClient,
    clientId: string,
    next: { phone: string; verifiedAt: Date },
  ): Promise<void>;

  /** Stamp `phoneVerified` on one client row (caller decides whether due). */
  markPhoneVerified(
    tx: Prisma.TransactionClient,
    clientId: string,
    at: Date,
  ): Promise<void>;

  /**
   * Stamp `phoneVerified` on every live row carrying this phone number. Used
   * by the generic OTP grant, which cannot know the single owning row.
   */
  markPhoneVerifiedByPhone(
    tx: Prisma.TransactionClient,
    phone: string,
    at: Date,
  ): Promise<number>;

  /**
   * Attach an existing client row to a `User` login identity and stamp the
   * phone proof in the same named write (mobile OTP account merge).
   */
  linkClientToUser(
    tx: Prisma.TransactionClient,
    clientId: string,
    userId: string,
    at: Date,
  ): Promise<ClientAuthView>;

  /**
   * PDPL account deletion: anonymizes identity fields and bumps `tokenVersion`
   * so every outstanding session dies with the same write.
   */
  anonymizeForDeletion(
    tx: Prisma.TransactionClient,
    clientId: string,
    at: Date,
  ): Promise<void>;

  /**
   * Claim an existing walk-in (guest) client row into a full password account:
   * sets the password hash, stamps the proven channel(s), upgrades the account
   * type and records consent — one named write, same transaction.
   */
  claimGuestClient(
    tx: Prisma.TransactionClient,
    clientId: string,
    next: {
      passwordHash: string;
      emailVerified?: Date | null;
      phoneVerified?: Date | null;
      name?: string;
      consentedAt: Date;
      consentVersion: string;
    },
  ): Promise<ClientAuthView>;

  /**
   * Client-profile edits from the authenticated account page. Every field is
   * named and optional; absent fields stay untouched. Callers keep ownership
   * of the conflict-sentinel and verification policy around the call.
   */
  updateClientProfile(
    tx: Prisma.TransactionClient,
    clientId: string,
    next: {
      email?: string;
      emailVerified?: Date | null;
      phone?: string | null;
      name?: string;
      firstName?: string | null;
      middleName?: string | null;
      lastName?: string | null;
      avatarUrl?: string | null;
      preferredLocale?: string;
      pushEnabled?: boolean;
    },
  ): Promise<void>;

  /** Attach an `Employee` row to its newly created `User` login identity. */
  linkEmployeeToUser(
    tx: Prisma.TransactionClient,
    employeeId: string,
    userId: string,
  ): Promise<void>;

  /** Adopt a proven contact address onto the `Employee` row. */
  setEmployeeContact(
    tx: Prisma.TransactionClient,
    employeeId: string,
    next: { email?: string; phone?: string },
  ): Promise<void>;

  recordPasswordHistory(
    tx: Prisma.TransactionClient,
    clientId: string,
    hash: string,
    depth: number,
  ): Promise<void>;

  listRecentPasswordHashes(
    tx: Prisma.TransactionClient,
    clientId: string,
    limit: number,
  ): Promise<string[]>;
}
