import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';
import { createPaymentStyles as createStyles } from '@/components/features/booking/payment-styles';
import { ScrollView, Text } from 'react-native';
import Animated, { Easing, FadeInDown } from 'react-native-reanimated';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Banknote, CreditCard, type LucideIcon } from 'lucide-react-native';
import { sawaaRadius, sawaaSpacing } from '@/theme/sawaa/tokens';
import { Glass } from '@/theme/components/Glass';
import { ErrorState } from '@/components/ui/ErrorState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { FloatingCta } from '@/components/ui/FloatingCta';
import { BookingScreenFrame } from '@/components/features/booking/BookingScreenFrame';
import { PaymentOptionCell } from '@/components/features/booking/PaymentOptionCell';
import { AppButton } from '@/components/ui/AppButton';
import { goBackOrHome } from '@/lib/navigation';
import { useDir } from '@/hooks/useDir';
import { useReduceMotion } from '@/hooks/useA11y';
import { getFontName } from '@/theme/fonts';
import { clientBookingsService } from '@/services/client/bookings';
import { useNativePaymentCapabilities } from '@/features/payments/native-payment-capabilities';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { invalidateClientBookingResources } from '@/hooks/queries/invalidateClientBookingResources';
import { formatCurrencyAmount } from '@/lib/currency-display';
import type { DeliveryType } from '@/types/booking-enums';
import { useBankTransferSettings } from '@/hooks/queries';
import { isClientBankTransferAvailable } from '@/features/booking/payment-methods';
import { showBookingPaymentError } from '@/features/booking/booking-payment-error';
import { useAppSelector } from '@/hooks/use-redux';
import {
  bookingPaymentDraft,
  clearPendingBookingCheckout,
  resolvePendingBookingResume,
  savePendingBookingCheckout,
  type BookingPaymentDraft,
} from '@/features/booking/payment-resume-state';
type Method = 'card' | 'apple_pay' | 'bank_transfer';
export default function BookingPaymentScreen() {
  const colors = useSawaaColors();
  const { t } = useTranslation();
  const native = useNativePaymentCapabilities();
  const inFlight = useRef(false);
  const queryClient = useQueryClient();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const params = useLocalSearchParams<{
    serviceId?: string;
    employeeId?: string;
    branchId?: string;
    deliveryType?: DeliveryType;
    scheduledAt?: string;
    durationOptionId?: string;
    amount?: string;
    currency?: string;
    /** Set when this screen is re-entered to resume an existing invoice. */
    bookingId?: string;
    invoiceId?: string;
  }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const dir = useDir();
  const reduceMotion = useReduceMotion();
  const [footerHeight, setFooterHeight] = useState(180);
  const bankTransferQuery = useBankTransferSettings();
  const bankTransferSettings = bankTransferQuery.data;
  const f600 = getFontName(dir.locale, '600');
  const [method, setMethod] = useState<Method>('card');
  const [submitting, setSubmitting] = useState(false);
  const userId = useAppSelector((state) => state.auth.user?.id ?? null);
  const userRef = useRef(userId);
  userRef.current = userId;
  const draft = useMemo<BookingPaymentDraft | null>(() => bookingPaymentDraft({ branchId: params.branchId, employeeId: params.employeeId, serviceId: params.serviceId, scheduledAt: params.scheduledAt, durationOptionId: params.durationOptionId, deliveryType: params.deliveryType }), [params.branchId, params.employeeId, params.serviceId, params.scheduledAt, params.durationOptionId, params.deliveryType]);
  const [createdBooking, setCreatedBooking] = useState<{ bookingId: string; invoiceId: string | null } | null>(null);
  // Keeps a server-created booking identity even if persisting the resume record fails, so retries never create a second booking.
  const createdRef = useRef<{ ownerKey: string; bookingId: string; invoiceId: string | null } | null>(null);
  const ownerKey = JSON.stringify([userId, draft]);
  const [resumeState, setResumeState] = useState<'loading' | 'ready' | 'invalid'>('loading');
  const [resumeRetry, setResumeRetry] = useState(0);
  const [resumeReadRetryable, setResumeReadRetryable] = useState(false);
  const parsedAmount = params.amount ? Number(params.amount) : 0;
  const hasAmount = Number.isFinite(parsedAmount) && parsedAmount > 0;
  const total = hasAmount ? parsedAmount : 0;
  const formatMoney = (halalas: number) => formatCurrencyAmount(halalas, params.currency, dir.isRTL);
  const methods = useMemo<Array<{ key: Method; icon: LucideIcon | null; labelAr: string; labelEn: string; subAr: string; subEn: string }>>(() => [
    { key: 'card', icon: CreditCard, labelAr: t('nativePayment.cards'), labelEn: t('nativePayment.cards'), subAr: t('nativePayment.cardNetworks'), subEn: t('nativePayment.cardNetworks') },
    { key: 'apple_pay', icon: null, labelAr: t('payment.applePay'), labelEn: t('payment.applePay'), subAr: t('payment.oneTouch'), subEn: t('payment.oneTouch') },
    { key: 'bank_transfer', icon: Banknote, labelAr: t('payment.bankTransferLabel'), labelEn: t('payment.bankTransferLabel'), subAr: t('payment.transferReceiptDescription'), subEn: t('payment.transferReceiptDescription') },
  ], [t]);
  const availableMethods = useMemo(() => methods.filter((paymentMethod) => {
    if (paymentMethod.key === 'bank_transfer') return isClientBankTransferAvailable(bankTransferSettings);
    if (paymentMethod.key === 'apple_pay') return native.enabled && native.applePayAvailable;
    return native.enabled;
  }), [methods, native.enabled, native.applePayAvailable, bankTransferSettings]);
  useEffect(() => {
    if (native.isLoading || native.isError) return;
    if (!availableMethods.some((candidate) => candidate.key === method) && availableMethods.length) {
      setMethod(availableMethods[0].key);
    }
  }, [availableMethods, method, native.isLoading, native.isError]);
  useEffect(() => {
    let active = true;
    setResumeState('loading');
    setResumeReadRetryable(false);
    setCreatedBooking(null);
    const known = createdRef.current;
    if (userId && known && known.ownerKey === ownerKey) {
      setCreatedBooking({ bookingId: known.bookingId, invoiceId: known.invoiceId });
      setResumeState('ready');
      return () => { active = false; };
    }
    if (!userId || (!draft && !params.bookingId)) { setResumeState('invalid'); return () => { active = false; }; }
    void resolvePendingBookingResume(userId, draft, params.bookingId
      ? { bookingId: params.bookingId, ...(params.invoiceId ? { invoiceId: params.invoiceId } : {}) } : undefined)
      .then((result) => {
        if (!active) return;
        if (result.kind === 'invalid' || (result.kind === 'missing' && !!params.bookingId)) {
          setResumeReadRetryable(true);
          setResumeState('invalid');
        } else if (result.kind === 'missing') {
          setResumeState('ready');
        } else if (result.kind === 'complete') {
          if (result.checkout.draft) void clearPendingBookingCheckout(userId, result.checkout.draft).catch(() => undefined);
          router.replace({ pathname: '/(client)/booking/success', params: {
            bookingId: result.booking.id, ...(result.booking.invoiceId ? { invoiceId: result.booking.invoiceId } : {}),
          } });
        } else if (result.kind === 'ready') {
          setCreatedBooking({ bookingId: result.checkout.bookingId, invoiceId: result.checkout.invoiceId });
          setResumeState('ready');
        }
      })
      .catch(() => { if (active) { setResumeReadRetryable(true); setResumeState('invalid'); } });
    return () => { active = false; };
  }, [draft, ownerKey, params.bookingId, params.invoiceId, router, userId, resumeRetry]);
  const canPay =
    resumeState === 'ready' &&
    (!!createdBooking || !!draft) &&
    Boolean(userId) && availableMethods.some((candidate) => candidate.key === method) && !submitting;
  const handlePay = async () => {
    if (!canPay || inFlight.current) return;
    inFlight.current = true;
    setSubmitting(true);
    let resumeSafe = Boolean(createdBooking);
    try {
      let booking = createdBooking ?? (createdRef.current?.ownerKey === ownerKey ? createdRef.current : null);
      if (booking && !createdBooking) { resumeSafe = true; setCreatedBooking({ bookingId: booking.bookingId, invoiceId: booking.invoiceId }); }
      if (!booking) {
        if (!userId || !draft) throw new Error('Booking details are unavailable');
        try {
          const created = await clientBookingsService.create({
            branchId: params.branchId!,
            employeeId: params.employeeId!,
            serviceId: params.serviceId!,
            scheduledAt: params.scheduledAt!,
            durationOptionId: params.durationOptionId,
            deliveryType: params.deliveryType,
          });
          booking = { bookingId: created.id, invoiceId: created.invoiceId ?? null };
          createdRef.current = { ownerKey, ...booking };
          resumeSafe = true;
          setCreatedBooking(booking);
          if (userRef.current === userId) void invalidateClientBookingResources(queryClient);
        } catch (error) {
          setResumeReadRetryable(false);
          setResumeState('invalid');
          throw error;
        }
        try {
          await savePendingBookingCheckout(userId, draft, booking);
        } catch {
          // The booking exists server-side and its identity is kept in memory; continue to payment with it.
        }
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      if (userRef.current !== userId) return;
      if (method === 'bank_transfer') {
        if (!booking.invoiceId) {
          router.replace({
            pathname: '/(client)/booking/success',
            params: { bookingId: booking.bookingId },
          });
          return;
        }
        router.replace({
          pathname: '/(client)/booking/bank-transfer',
          params: {
            invoiceId: booking.invoiceId,
            amount: String(total),
            bookingId: booking.bookingId,
          },
        });
        return;
      }
      if (!booking.invoiceId) {
        router.replace({
          pathname: '/(client)/booking/success',
          params: { bookingId: booking.bookingId },
        });
        return;
      }
      router.replace({
        pathname: '/(client)/payments/native-checkout',
        params: {
          bookingId: booking.bookingId,
          invoiceId: booking.invoiceId,
          method: method === 'apple_pay' ? 'APPLE_PAY' : 'ONLINE_CARD',
        },
      });
      await Promise.resolve();
    } catch (err) {
      if (!resumeSafe) setResumeState('invalid');
      showBookingPaymentError(err, t, () => router.push('/(client)/(tabs)/appointments'));
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  const footer = (
    <FloatingCta onHeightChange={setFooterHeight}>
      <AppButton testID="booking-payment-submit"
        label={hasAmount ? t('booking.payAmount', { amount: formatMoney(total) }) : t('booking.continue')}
        onPress={handlePay} disabled={!canPay} loading={submitting}
      />
    </FloatingCta>
  );

  return (
    <BookingScreenFrame footer={footer}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + sawaaSpacing.md, paddingBottom: footerHeight + sawaaSpacing.lg }]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={reduceMotion ? undefined : FadeInDown.duration(500).easing(Easing.out(Easing.cubic))}>
          <ScreenHeader title={t('booking.paymentMethod')} onBack={() => goBackOrHome(router, '/(client)/(tabs)/home')} />
        </Animated.View>

        {hasAmount ? (
          <Animated.View entering={reduceMotion ? undefined : FadeInDown.delay(80).duration(600).easing(Easing.out(Easing.cubic))}>
            <Glass recipe="frost" radius={sawaaRadius.tile} padding={sawaaSpacing.lg}>
              <Text style={[styles.amount, { fontFamily: f600, textAlign: dir.textAlign, writingDirection: dir.writingDirection }]}>
                {t('payment.totalAmount', { amount: formatMoney(total) })}
              </Text>
            </Glass>
          </Animated.View>
        ) : null}

        {resumeState === 'invalid' ? <ErrorState
          title={t('payment.checkoutUnavailable')}
          description={t(resumeReadRetryable ? 'payment.checkoutUnavailableDescription' : 'payment.checkoutUncertainDescription')}
          onRetry={resumeReadRetryable ? () => setResumeRetry((attempt) => attempt + 1) : undefined}
        /> : null}
        {native.isError || bankTransferQuery.isError ? <ErrorState
          title={t('payment.methodsError')}
          retryLabel={t('common.retry')}
          onRetry={() => { native.refetch(); if (bankTransferQuery.isError) void bankTransferQuery.refetch(); }}
        /> : !native.isLoading && !bankTransferQuery.isLoading && availableMethods.length === 0 ? <ErrorState
          title={t('payment.methodsUnavailable')}
          description=""
          onRetry={() => { native.refetch(); void bankTransferQuery.refetch(); }}
        /> : null}
        {availableMethods.length > 0 ? (
          <Glass recipe="frost" radius={sawaaRadius.tile} padding={sawaaSpacing.md} style={styles.methodsTile}>
            {availableMethods.map((m, i) => (
              <Animated.View
                key={m.key}
                entering={reduceMotion ? undefined : FadeInDown.delay(160 + i * 80).duration(700).easing(Easing.out(Easing.cubic))}
              >
                <PaymentOptionCell
                  label={dir.isRTL ? m.labelAr : m.labelEn}
                  description={dir.isRTL ? m.subAr : m.subEn}
                  icon={m.icon}
                  selected={method === m.key}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setMethod(m.key);
                  }}
                  accessibilityLabel={m.labelEn}
                  dir={dir}
                />
              </Animated.View>
            ))}
          </Glass>
        ) : null}
      </ScrollView>
    </BookingScreenFrame>
  );
}
