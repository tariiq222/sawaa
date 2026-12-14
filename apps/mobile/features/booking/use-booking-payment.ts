import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { invalidateClientBookingResources } from '@/hooks/queries/invalidateClientBookingResources';
import { useFocusEffect, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';

import { showBookingPaymentError } from '@/features/booking/booking-payment-error';
import { useAppSelector } from '@/hooks/use-redux';
import { useBankTransferSettings, useBookPackageCredit, usePublicPaymentMethods } from '@/hooks/queries';
import { clientBookingsService } from '@/services/client/bookings';
import { clientPaymentsService } from '@/services/client/payments';
import { getSessionEpoch, isSessionCurrent } from '@/services/native-session-state';
import { getOutstandingHalalas } from '@/lib/invoice-outstanding';
import { useNativePaymentCapabilities } from '@/features/payments/native-payment-capabilities';
import { isClientBankTransferAvailable } from '@/features/booking/payment-methods';
import {
  bookingPaymentDraft,
  savePendingBookingCheckout,
  resolvePendingBookingResume,
  type PendingBookingCheckout,
  type BookingCheckoutUnavailableReason,
} from '@/features/booking/payment-resume-state';
import type { DeliveryType } from '@/types/booking-enums';

/**
 * Bank transfer can only be uploaded for what the invoice still owes. The server's committed
 * payments (any device, any flow) decide. Returns the message key that blocks it, or null.
 */
async function bankTransferBlocked(invoiceId: string): Promise<string | null> {
  try {
    const outstanding = getOutstandingHalalas(await clientPaymentsService.getInvoice(invoiceId));
    return outstanding === null || outstanding <= 0 ? 'booking.invoicePaymentInProgress' : null;
  } catch {
    return 'nativePayment.verificationError';
  }
}

/**
 * Payment methods offered for a brand-new booking (the wizard path).
 * `at_center` creates a confirmed booking with no online invoice; reception
 * collects the amount later.
 */
export type BookingPaymentMethod = 'card' | 'apple_pay' | 'bank_transfer' | 'at_center';

export interface BookingPaymentInput {
  clinicId?: string;
  branchId?: string;
  employeeId?: string;
  serviceId?: string;
  scheduledAt?: string;
  durationOptionId?: string;
  deliveryType?: DeliveryType;
  amount?: string;
  currency?: string;
  /** Route param carried so a return to the time step keeps its step count. */
  steps?: string;
}

/**
 * Creates the booking for the current wizard draft and starts its payment.
 * The existing-invoice resume path stays in `booking/payment.tsx`; this hook
 * covers only a booking created from the review step.
 */
export function useBookingPayment(input: BookingPaymentInput, enabled = true) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const userId = useAppSelector((state) => state.auth.user?.id ?? null);
  const creditBooking = useBookPackageCredit({ silentError: true });
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const bankQuery = useBankTransferSettings(Boolean(userId));
  const methodsQuery = usePublicPaymentMethods();
  const native = useNativePaymentCapabilities();
  const userRef = useRef(userId);
  userRef.current = userId;
  const bankTransferSettings = bankQuery.data;
  const paymentMethods = methodsQuery.data;
  const methodsLoading = methodsQuery.isLoading || bankQuery.isLoading || (Boolean(userId) && native.isLoading);
  const methodsError = methodsQuery.isError || bankQuery.isError || (Boolean(userId) && native.isError);
  const retryMethods = () => { void methodsQuery.refetch(); void bankQuery.refetch(); void native.refetch(); };
  const refreshRef = useRef(retryMethods); refreshRef.current = retryMethods;
  useFocusEffect(useCallback(() => { if (userId) refreshRef.current(); }, [userId]));
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && userId) refreshRef.current();
    });
    return () => subscription.remove();
  }, [userId]);
  const inFlight = useRef(false);
  const pending = useRef<{ key: string; checkout: PendingBookingCheckout } | null>(null);
  const [method, setMethod] = useState<BookingPaymentMethod>('card');
  const [submitting, setSubmitting] = useState(false);

  const onlineEnabled = paymentMethods?.moyasarEnabled === true && native.enabled;
  const atCenterEnabled = paymentMethods?.atClinicEnabled === true;
  const bankTransferAvailable = isClientBankTransferAvailable(bankTransferSettings);

  const availableMethods = useMemo<BookingPaymentMethod[]>(() => {
    const methods: BookingPaymentMethod[] = [];
    if (onlineEnabled) methods.push('card');
    if (onlineEnabled && native.applePayAvailable) methods.push('apple_pay');
    if (bankTransferAvailable) methods.push('bank_transfer');
    if (atCenterEnabled) methods.push('at_center');
    return methods;
  }, [onlineEnabled, native.applePayAvailable, bankTransferAvailable, atCenterEnabled]);

  // Keep the selection valid when the offered methods change (for example a
  // deployment with online payment disabled must default to pay-at-center
  // instead of leaving an unselectable card method active).
  useEffect(() => {
    if (methodsLoading || methodsError || availableMethods.length === 0) return;
    if (availableMethods.includes(method)) return;
    setMethod(availableMethods[0]);
  }, [availableMethods, method, methodsLoading, methodsError]);

  const draft = useMemo(
    () => bookingPaymentDraft({
      branchId: input.branchId,
      employeeId: input.employeeId,
      serviceId: input.serviceId,
      scheduledAt: input.scheduledAt,
      durationOptionId: input.durationOptionId?.trim() || undefined,
      deliveryType: input.deliveryType,
    }),
    [input.branchId, input.employeeId, input.serviceId, input.scheduledAt, input.durationOptionId, input.deliveryType],
  );

  const ownerScope = JSON.stringify([userId, draft]);
  const [unavailable, setUnavailable] = useState<{ scope: string; reason: BookingCheckoutUnavailableReason } | null>(null);
  const unavailableReason = unavailable?.scope === ownerScope ? unavailable.reason : undefined;
  const ownerScopeRef = useRef(ownerScope);
  ownerScopeRef.current = ownerScope;
  const total = input.amount ? Number(input.amount) : 0;

  // A lost reservation response must never become a new paid booking on the same screen.
  const [blockedCredits, setBlockedCredits] = useState<ReadonlySet<string>>(() => new Set());
  const creditBlocked = blockedCredits.has(ownerScope);
  const canStart = enabled && !creditBlocked
    && !unavailableReason
    && !submitting
    && !methodsLoading && !methodsError
    && availableMethods.length > 0
    && Boolean(userId)
    && Boolean(input.branchId && input.employeeId && input.serviceId && input.scheduledAt && draft);

  const canEditVisit = !creditBlocked && !unavailableReason && !submitting && pending.current?.key !== ownerScope;
  const canBookWithCredit = enabled && canEditVisit && Boolean(userId && draft?.durationOptionId && draft.deliveryType);
  const bookWithCredit = async (creditId: string) => {
    if (!canBookWithCredit || !creditId || !userId || !draft?.durationOptionId || !draft.deliveryType ||
        inFlight.current || pending.current?.key === ownerScope || ownerScopeRef.current !== ownerScope) return;
    const epoch = getSessionEpoch();
    const current = () => mounted.current && isSessionCurrent(epoch) && ownerScopeRef.current === ownerScope;
    const review = (message: string) => Alert.alert(t('packages.bookTitle'), message, [
      { text: t('common.ok'), style: 'cancel' },
      { text: t('client.appointments'), onPress: () => { if (current()) router.push('/(client)/(tabs)/appointments'); } },
    ]);
    inFlight.current = true;
    setSubmitting(true);
    let sent = false;
    try {
      const existing = await resolvePendingBookingResume(userId, draft);
      if (!current()) return;
      if (existing.kind !== 'missing') {
        if (existing.kind !== 'invalid') pending.current = { key: ownerScope, checkout: existing.checkout };
        review(t('booking.packageCreditExistingBooking'));
        return;
      }
      sent = true;
      const result = await creditBooking.mutateAsync({
        creditId, branchId: draft.branchId, employeeId: draft.employeeId, serviceId: draft.serviceId,
        durationOptionId: draft.durationOptionId, scheduledAt: draft.scheduledAt,
        deliveryType: draft.deliveryType === 'online' ? 'ONLINE' : 'IN_PERSON',
      });
      if (!current()) return;
      if (!result?.id || result.packageCreditId !== creditId || result.status !== 'CONFIRMED') {
        throw new Error('Credit booking not verified');
      }
      const identity = { bookingId: result.id, invoiceId: null };
      pending.current = { key: ownerScope, checkout: { ...identity, draft } };
      setBlockedCredits(previous => new Set(previous).add(ownerScope));
      await savePendingBookingCheckout(userId, draft, identity);
      if (current()) router.replace({ pathname: '/(client)/appointment/[id]', params: { id: result.id } });
    } catch (error) {
      if (!current()) return;
      const status = (error as { response?: { status?: number } } | null)?.response?.status;
      const uncertain = sent && ![400, 403, 404, 409, 422].includes(status ?? 0);
      if (uncertain) setBlockedCredits(previous => new Set(previous).add(ownerScope));
      if (sent) void invalidateClientBookingResources(queryClient);
      review(t(uncertain ? 'booking.packageCreditUncertain' : 'packages.bookingError'));
    } finally {
      inFlight.current = false;
      if (mounted.current) setSubmitting(false);
    }
  };

  const canPay = canStart && availableMethods.includes(method);

  const start = useCallback(async (selected: BookingPaymentMethod, prepareOnly = false, bound?: Pick<PendingBookingCheckout, 'bookingId' | 'invoiceId'>): Promise<PendingBookingCheckout | null> => {
    if (!canStart || !availableMethods.includes(selected) || !userId || !draft || inFlight.current) return null;
    inFlight.current = true;
    setSubmitting(true);
    try {
      const key = JSON.stringify([userId, draft]);
      // Keep a known identity even if verification fails. Every retry still verifies it
      // on the server; losing storage must never turn it into a fresh booking request.
      if (bound) pending.current = { key, checkout: { ...bound, draft } };
      const remembered = pending.current?.key === key ? pending.current.checkout : undefined;
      const resume = await resolvePendingBookingResume(userId, draft, bound ?? remembered);
      if (userRef.current !== userId || ownerScopeRef.current !== ownerScope) return null;
      if (resume.kind === 'invalid') {
        if (resume.unavailableReason) { setUnavailable({ scope: ownerScope, reason: resume.unavailableReason }); return null; }
        throw new Error('Invalid pending booking');
      }
      let booking: PendingBookingCheckout;
      if (resume.kind === 'ready' || resume.kind === 'complete') {
        booking = resume.checkout;
        pending.current = { key, checkout: booking };
        if (resume.kind === 'complete') {
          void invalidateClientBookingResources(queryClient);
          router.replace({ pathname: '/(client)/booking/success', params: {
            bookingId: booking.bookingId, ...(booking.invoiceId ? { invoiceId: booking.invoiceId } : {}),
          } });
          return null;
        }
        // An existing online invoice cannot be converted into pay-at-center.
        if (selected === 'at_center') {
          Alert.alert(t('booking.paymentMethod'), t('booking.existingOnlineInvoice'), [{ text: t('common.ok') }]);
          return null;
        }
        // Committed payments (such as a pending card/Apple Pay attempt) reserve the invoice amount,
        // so a bank-transfer receipt would be rejected as already reserved.
        const blocked = selected === 'bank_transfer' && booking.invoiceId
          ? await bankTransferBlocked(booking.invoiceId) : null;
        if (blocked) {
          Alert.alert(t('booking.paymentMethod'), t(blocked), [{ text: t('common.ok') }]);
          return null;
        }
      } else {
        const created = await clientBookingsService.create({
          branchId: draft.branchId,
          employeeId: draft.employeeId,
          serviceId: draft.serviceId,
          scheduledAt: draft.scheduledAt,
          ...(draft.durationOptionId ? { durationOptionId: draft.durationOptionId } : {}),
          deliveryType: input.deliveryType,
          ...(selected === 'at_center' ? { payAtClinic: true } : {}),
        });
        if (userRef.current === userId) void invalidateClientBookingResources(queryClient);
        booking = { bookingId: created.id, invoiceId: created.invoiceId ?? null, draft };
        // Retain identity even if persisting the resume record itself fails.
        pending.current = { key, checkout: booking };
        await savePendingBookingCheckout(userId, draft, booking);
      }
      if (userRef.current !== userId || ownerScopeRef.current !== ownerScope) return null;
      if (prepareOnly && booking.invoiceId) return booking;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      if (selected === 'at_center') {
        router.replace({
          pathname: '/(client)/booking/success',
          params: {
            bookingId: booking.bookingId,
            ...(booking.invoiceId ? { invoiceId: booking.invoiceId } : {}),
          },
        });
        return null;
      }

      if (selected === 'bank_transfer') {
        if (!booking.invoiceId) {
          router.replace({ pathname: '/(client)/booking/success', params: { bookingId: booking.bookingId } });
          return null;
        }
        router.replace({
          pathname: '/(client)/booking/bank-transfer',
          params: { invoiceId: booking.invoiceId, amount: String(total), bookingId: booking.bookingId },
        });
        return null;
      }

      if (!booking.invoiceId) {
        router.replace({ pathname: '/(client)/booking/success', params: { bookingId: booking.bookingId } });
        return null;
      }

      router.push({
        pathname: '/(client)/payments/native-checkout',
        params: {
          bookingId: booking.bookingId,
          invoiceId: booking.invoiceId,
          method: selected === 'apple_pay' ? 'APPLE_PAY' : 'ONLINE_CARD',
          fromBookingConfirm: 'true',
          ...(input.clinicId ? { clinicId: input.clinicId } : {}),
          ...(input.steps ? { steps: input.steps } : {}),
        },
      });
      return null;
    } catch (err) {
      showBookingPaymentError(err, t, () => router.push('/(client)/(tabs)/appointments'));
      return null;
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }, [canStart, availableMethods, userId, draft, ownerScope, input.deliveryType, input.clinicId, input.steps, router, queryClient, total, t]);

  const pay = useCallback((selected: BookingPaymentMethod = method, bound?: Pick<PendingBookingCheckout, 'bookingId' | 'invoiceId'>) => start(selected, false, bound), [start, method]);
  const prepareApplePay = useCallback(() => start('apple_pay', true), [start]);
  const reviewAvailability = () => {
    if (!userId || !input.serviceId || !input.employeeId || !input.branchId) return;
    router.replace({ pathname: '/(client)/booking/[serviceId]', params: {
      serviceId: input.serviceId, employeeId: input.employeeId, branchId: input.branchId,
      ...(input.clinicId ? { clinicId: input.clinicId } : {}),
      ...(input.steps ? { steps: input.steps } : {}),
    } });
  };

  return { canStart, canEditVisit, canBookWithCredit, bookWithCredit, prepareApplePay, method, setMethod, availableMethods, submitting, canPay, pay, total, methodsLoading, methodsError, retryMethods, unavailableReason, reviewAvailability };
}
