import type { AvailableSlot } from '@sawaa/shared';
import { publicFetch } from '@/lib/public-fetch';

/**
 * Booking input for an AUTHENTICATED client. The client identity is taken from
 * the httpOnly session cookie (`client_access_token`) by the backend
 * `ClientSessionGuard` — never from the request body. The previous guest path
 * (raw name/phone/email + OTP session token) has been removed.
 */
export interface AuthedBookingPayload {
  serviceId: string;
  employeeId: string;
  branchId: string;
  scheduledAt: string;
  /** Specific duration/price option chosen for the service */
  durationOptionId?: string;
  /** Delivery channel (IN_PERSON or ONLINE) */
  deliveryType?: 'IN_PERSON' | 'ONLINE';
  /**
   * Legacy booking type — prefer deliveryType for new code. Mirrors the backend
   * `BookingType` enum (INDIVIDUAL | WALK_IN | GROUP); ONLINE is a deliveryType,
   * not a booking type, so it is rejected in this position by the contract.
   */
  bookingType?: 'INDIVIDUAL' | 'WALK_IN' | 'GROUP';
  couponCode?: string;
  notes?: string;
  /** Confirm immediately and collect payment at the center. */
  payAtClinic?: boolean;
}

/**
 * The create-booking handler returns the persisted booking row plus the
 * generated invoice id. `status` is the authoritative backend booking status
 * (e.g. CONFIRMED for pay-at-clinic / zero-price bookings, AWAITING_PAYMENT
 * for online-paid ones); `invoiceId` is null whenever no online payment is
 * due, so the client must branch on `status`, not on invoice presence alone.
 */
export interface AuthedBookingResponse {
  id: string;
  status: string;
  invoiceId: string | null;
}

export interface PublicBranch {
  id: string;
  nameAr: string;
  nameEn: string | null;
  city: string | null;
  addressAr: string | null;
  /** True when the backend designates this as the centre's main branch. */
  isMain: boolean;
}

/** Backend public endpoints sometimes return `{ data: T }`, sometimes `T` directly. */
function unwrap<T>(json: unknown): T {
  if (json && typeof json === 'object' && 'data' in json) {
    return (json as { data: T }).data;
  }
  return json as T;
}

export async function getPublicBranches(): Promise<PublicBranch[]> {
  const json = await publicFetch<unknown>('/public/branches', { cache: 'no-store' });
  return unwrap<PublicBranch[]>(json);
}

export interface AvailabilityDay {
  date: string;
  hasSlots: boolean;
}

export async function getPublicAvailabilityDays(
  employeeId: string,
  opts: {
    serviceId?: string;
    branchId?: string;
    startDate?: string;
    days?: number;
    /** Specific duration option chosen in the wizard — keeps the date strip on the same duration context as the slot fetch. */
    durationOptionId?: string;
    /** Explicit session duration in minutes (overrides the option lookup). */
    durationMins?: number;
    deliveryType?: 'IN_PERSON' | 'ONLINE';
    bookingType?: 'INDIVIDUAL' | 'WALK_IN' | 'GROUP';
  } = {},
): Promise<AvailabilityDay[]> {
  const params = new URLSearchParams();
  if (opts.serviceId) params.set('serviceId', opts.serviceId);
  if (opts.branchId) params.set('branchId', opts.branchId);
  if (opts.startDate) params.set('startDate', opts.startDate);
  if (opts.days) params.set('days', String(opts.days));
  if (opts.durationOptionId) params.set('durationOptionId', opts.durationOptionId);
  if (opts.durationMins) params.set('durationMins', String(opts.durationMins));
  if (opts.deliveryType) params.set('deliveryType', opts.deliveryType);
  if (opts.bookingType) params.set('bookingType', opts.bookingType);
  const qs = params.toString();
  const json = await publicFetch<unknown>(
    `/public/employees/${employeeId}/availability/days${qs ? `?${qs}` : ''}`,
    { cache: 'no-store' },
  );
  return unwrap<AvailabilityDay[]>(json);
}

export async function getPublicAvailability(
  employeeId: string,
  date: string,
  serviceId?: string,
  branchId?: string,
  opts: {
    durationOptionId?: string;
    deliveryType?: 'IN_PERSON' | 'ONLINE';
    bookingType?: 'INDIVIDUAL' | 'WALK_IN' | 'GROUP';
  } = {},
): Promise<AvailableSlot[]> {
  const params = new URLSearchParams({ date });
  if (serviceId) params.set('serviceId', serviceId);
  if (branchId) params.set('branchId', branchId);
  if (opts.durationOptionId) params.set('durationOptionId', opts.durationOptionId);
  if (opts.deliveryType) params.set('deliveryType', opts.deliveryType);
  if (opts.bookingType) params.set('bookingType', opts.bookingType);
  const json = await publicFetch<unknown>(
    `/public/employees/${employeeId}/availability?${params}`,
    { cache: 'no-store' },
  );
  return unwrap<AvailableSlot[]>(json);
}

/**
 * Create a booking for the currently-logged-in client. Authentication is the
 * httpOnly session cookie sent via `credentials: 'include'`; there is no Bearer
 * token. The backend derives `clientId` from the session.
 */
export async function createBooking(payload: AuthedBookingPayload): Promise<AuthedBookingResponse> {
  // Config-priced (inherit) delivery types carry an empty durationOptionId from
  // booking-options; omit it so the backend @IsUUID validation is not tripped.
  const body = { ...payload };
  if (!body.durationOptionId) delete body.durationOptionId;
  const json = await publicFetch<unknown>('/client/bookings', {
    method: 'POST',
    credentials: 'include',
    body: JSON.stringify(body),
  });
  return unwrap<AuthedBookingResponse>(json);
}

/**
 * Initialize a Moyasar payment for the invoice generated by the booking.
 * Authenticated via the session cookie. `init-client-payment` expects an
 * `invoiceId` (not a bookingId).
 */
export async function initPayment(invoiceId: string): Promise<{ paymentId: string; redirectUrl: string }> {
  const json = await publicFetch<unknown>('/client/payments/init', {
    method: 'POST',
    credentials: 'include',
    body: JSON.stringify({ invoiceId }),
  });
  return unwrap<{ paymentId: string; redirectUrl: string }>(json);
}

export interface ReconcileBookingPaymentResult {
  bookingId: string;
  status: string;
  paymentStatus: string;
  reconciled: boolean;
  checkedAt: string;
}

/**
 * Ask the backend to re-check the gateway for a booking whose webhook is late.
 * Authenticated via the client session cookie. Callers must treat any failure
 * (401/404/429/network) as "no new information".
 */
export async function reconcileBookingPayment(
  bookingId: string,
  signal?: AbortSignal,
): Promise<ReconcileBookingPaymentResult> {
  const json = await publicFetch<unknown>(
    `/client/payments/bookings/${encodeURIComponent(bookingId)}/reconcile`,
    { method: 'POST', credentials: 'include', signal },
  );
  return unwrap<ReconcileBookingPaymentResult>(json);
}

/**
 * Which collection paths the backend can actually accept right now.
 *
 * `moyasarEnabled` is false when online payment is disabled in the dashboard OR
 * the Moyasar gateway is not configured, so a surface that reads this never
 * offers a method `create-booking` / `payments/init` would reject.
 */
export interface PublicPaymentMethods {
  moyasarEnabled: boolean;
  atClinicEnabled: boolean;
}

export async function getPublicPaymentMethods(): Promise<PublicPaymentMethods> {
  const json = await publicFetch<unknown>('/public/payments/methods', { cache: 'no-store' });
  const payload = unwrap<{ moyasarEnabled?: unknown; atClinicEnabled?: unknown }>(json);
  // Strict `=== true`: an unreadable payload must not resurface as an offered
  // method the backend would reject.
  return {
    moyasarEnabled: payload?.moyasarEnabled === true,
    atClinicEnabled: payload?.atClinicEnabled === true,
  };
}

// Backwards-compatible aliases for existing call sites (payment.api.ts re-export).
export { createBooking as createGuestBooking, initPayment as initGuestPayment };

export interface PractitionerBookingOption {
  deliveryType: 'IN_PERSON' | 'ONLINE';
  durationOptionId: string;
  durationMins: number;
  price: number;           // halalas
  currency: string;
  label: string | null;
}

export interface PractitionerBookingOptions {
  /** Older servers omit these flags. Preserve the catalogue fallback in that case. */
  showPrice?: boolean;
  showDuration?: boolean;
  useCustomPricing: boolean;
  disabledDeliveryTypes: Array<'IN_PERSON' | 'ONLINE'>;
  options: PractitionerBookingOption[];
}

export async function getPractitionerBookingOptions(
  serviceId: string,
  employeeId: string,
): Promise<PractitionerBookingOptions> {
  const json = await publicFetch<unknown>(
    `/public/services/${serviceId}/practitioners/${employeeId}/booking-options`,
    { cache: 'no-store' },
  );
  return unwrap<PractitionerBookingOptions>(json);
}
