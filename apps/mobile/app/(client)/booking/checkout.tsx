import React, { useCallback, useMemo, useRef, useState } from 'react';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { useBranding, useGroupSession } from '@/hooks/queries';
import { type ClientInvoice } from '@/services/client/payments';
import { formatHalalas } from '@/lib/money';
import { AquaBackground, PrimaryButton, sawaaType } from '@/theme/sawaa';
import { sawaaRadius, sawaaSpacing } from '@/theme/sawaa/tokens';
import { Glass } from '@/theme/components/Glass';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { goBackOrHome } from '@/lib/navigation';
import {
  useExistingBookingCheckout,
  canResumeOnlinePayment,
  canStartOnlinePayment,
  type ExistingBookingCheckoutPhase,
} from '@/features/booking/use-existing-booking-checkout';

function phaseCopy(phase: ExistingBookingCheckoutPhase, t: (key: string) => string) {
  switch (phase) {
    case 'loading': return { title: t('checkout.title'), body: t('checkout.loading') };
    case 'deposit_confirmed': return { title: t('checkout.depositConfirmed'), body: t('checkout.depositConfirmedDescription') };
    case 'success': return { title: t('checkout.success'), body: t('checkout.successDescription') };
    case 'pending': return { title: t('checkout.pending'), body: t('checkout.pendingDescription') };
    case 'failed': return { title: t('checkout.failed'), body: t('checkout.failedDescription') };
    case 'cancelled': return { title: t('checkout.cancelled'), body: t('checkout.failedDescription') };
    case 'expired': return { title: t('checkout.expired'), body: t('checkout.failedDescription') };
    case 'missing_invoice': return { title: t('checkout.missingInvoice'), body: t('checkout.missingInvoice') };
    case 'invoice_mismatch': return { title: t('checkout.invoiceMismatch'), body: t('checkout.invoiceMismatch') };
    case 'error': return { title: t('checkout.loadError'), body: t('checkout.loadError') };
    default: return { title: t('checkout.title'), body: t('checkout.continue') };
  }
}

function validAmount(value: number | string | undefined): number | null {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return null;
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
}

function remainingHalalas(invoice: ClientInvoice | null): number | null {
  if (!invoice || !Array.isArray(invoice.payments)) return null;
  const rawTotal = validAmount(invoice.total);
  if (rawTotal === null || !Number.isSafeInteger(Math.round(rawTotal))) return null;
  const total = Math.round(rawTotal);
  let completed = 0;
  for (const payment of invoice.payments) {
    if (payment.status !== 'COMPLETED') continue;
    const amount = validAmount(payment.amount);
    if (amount === null || !Number.isSafeInteger(amount)) return null;
    completed += amount;
    if (!Number.isSafeInteger(completed)) return null;
  }
  return Math.max(0, total - completed);
}

export default function ExistingBookingCheckoutScreen() {
  const colors = useSawaaColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { bookingId, invoiceId, programId } = useLocalSearchParams<{
    bookingId?: string;
    invoiceId?: string;
    programId?: string;
  }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const dir = useDir();
  const { t } = useTranslation();
  const f400 = getFontName(dir.locale, '400');
  const f700 = getFontName(dir.locale, '700');
  const brandingQuery = useBranding();
  const checkout = useExistingBookingCheckout({ bookingId, invoiceId });
  const { checkAgain } = checkout;
  const isGroup = (checkout.booking?.bookingType ?? checkout.booking?.type)?.toLowerCase() === 'group';
  const programQuery = useGroupSession(isGroup ? programId : undefined);
  const serviceName = dir.isRTL
    ? checkout.booking?.serviceNameAr ?? checkout.booking?.service?.nameAr ?? checkout.booking?.serviceName ?? checkout.booking?.service?.nameEn
    : checkout.booking?.serviceName ?? checkout.booking?.service?.nameEn ?? checkout.booking?.serviceNameAr ?? checkout.booking?.service?.nameAr;
  const bookingTitle = (isGroup ? programQuery.data?.title : undefined) ?? serviceName ?? t('checkout.appointment');
  // The checkout hook performs the initial read. Only a return to this screen
  // needs an additional check (for example after leaving for payment).
  const focusedOnce = useRef(false);
  useFocusEffect(useCallback(() => {
    if (focusedOnce.current) checkAgain();
    focusedOnce.current = true;
  }, [checkAgain]));
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const awaitingBookingConfirmation = checkout.phase === 'pending' &&
    checkout.invoice?.status.trim().toUpperCase() === 'PAID';
  const copy = awaitingBookingConfirmation
    ? { title: t('checkout.paidAwaitingConfirmation'), body: t('checkout.paidAwaitingConfirmationDescription') }
    : phaseCopy(checkout.phase, t);
  const amount = remainingHalalas(checkout.invoice);
  const currency = checkout.invoice?.currency ?? 'SAR';
  const amountText = amount !== null
    ? t('checkout.currency', {
        amount: formatHalalas(amount, { locale: dir.isRTL ? 'ar-SA' : 'en-US' }),
        currency,
      })
    : t('checkout.amountUnavailable');
  const canPay = Boolean(checkout.booking?.id && checkout.invoice?.id) && canStartOnlinePayment(checkout.invoice) && !submitting && (
    ['ready', 'failed', 'deposit_confirmed'].includes(checkout.phase) ||
    (checkout.phase === 'pending' && canResumeOnlinePayment(checkout.invoice))
  );

  const openPayment = async () => {
    if (!canPay || !checkout.invoice?.id) return;
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      router.replace({ pathname: '/(client)/payments/native-checkout', params: {
        invoiceId: checkout.invoice.id, bookingId: checkout.booking!.id,
      } });
      await Promise.resolve();
    } catch (error) {
      const message = error instanceof Error ? error.message : t('checkout.loadError');
      Alert.alert(t('checkout.title'), message);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  // Invoice PENDING also represents an unsubmitted reservation. The native
  // screen must reconcile it before offering a charge.
  const requiresPaymentCheck = checkout.phase === 'pending' ||
    checkout.invoice?.payments?.[0]?.status.trim().toUpperCase() === 'PENDING';
  const showPaymentChoice = canPay && checkout.invoice;
  const showRetry = !awaitingBookingConfirmation && ['pending', 'deposit_confirmed', 'error'].includes(checkout.phase);
  const showContact = Boolean(brandingQuery.data?.contactPhone) &&
    (awaitingBookingConfirmation || ['error', 'missing_invoice', 'invoice_mismatch', 'cancelled', 'expired'].includes(checkout.phase));

  return (
    <AquaBackground>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + sawaaSpacing.lg, paddingBottom: insets.bottom + 120 }]}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader title={copy.title} onBack={() => goBackOrHome(router, '/(client)/(tabs)/home')} />

        <Text style={[styles.body, { fontFamily: f400, textAlign: dir.textAlign }]}>
          {copy.body}
        </Text>

        {checkout.isRefreshing && checkout.phase === 'loading' ? <ActivityIndicator color={colors.teal[600]} /> : null}

        <Glass recipe="frost" radius={sawaaRadius.tile} padding={sawaaSpacing.lg} style={styles.card}>
          <Text style={[styles.label, { fontFamily: f400, textAlign: dir.textAlign }]}>
            {t(isGroup ? 'checkout.program' : 'checkout.service')}
          </Text>
          <Text style={[styles.value, { fontFamily: f700, textAlign: dir.textAlign }]}>
            {bookingTitle}
          </Text>
          {checkout.booking?.branchName || checkout.booking?.branchNameAr ? (
            <Text style={[styles.label, { fontFamily: f400, textAlign: dir.textAlign }]}>
              {dir.isRTL ? checkout.booking.branchNameAr ?? checkout.booking.branchName : checkout.booking.branchName ?? checkout.booking.branchNameAr}
            </Text>
          ) : null}
          {checkout.invoice ? (
            <View style={styles.amountBlock}>
              <Text style={[styles.label, { fontFamily: f400, textAlign: dir.textAlign }]}>
                {t('checkout.remainingAmount')}
              </Text>
              <Text style={[styles.amount, { fontFamily: f700, textAlign: dir.textAlign }]}>
                {amountText}
              </Text>
            </View>
          ) : null}
        </Glass>

        {showPaymentChoice && !requiresPaymentCheck ? (
          <Text style={[styles.body, { fontFamily: f400, textAlign: dir.textAlign }]}>
            {t('checkout.paymentMethods')}
          </Text>
        ) : null}
        {showPaymentChoice ? (
          <PrimaryButton
            label={t(requiresPaymentCheck ? 'checkout.checkPaymentStatus' : 'checkout.continue')}
            onPress={openPayment}
            disabled={!canPay}
            loading={submitting}
            fontFamily={f700}
          />
        ) : null}
        {showRetry ? (
          <PrimaryButton
            label={t('checkout.retry')}
            onPress={checkout.checkAgain}
            disabled={checkout.isRefreshing}
            loading={checkout.isRefreshing}
            fontFamily={f700}
          />
        ) : null}
        {['success', 'deposit_confirmed'].includes(checkout.phase) ? (
          <PrimaryButton
            label={t('checkout.appointments')}
            onPress={() => router.replace('/(client)/(tabs)/appointments')}
            fontFamily={f700}
          />
        ) : null}
        {showContact ? (
          <Pressable
            accessibilityRole="link"
            onPress={() => void Linking.openURL(`tel:${brandingQuery.data?.contactPhone}`)}
          >
            <Text style={[styles.contact, { fontFamily: f700, textAlign: 'center' }]}>
              {t('checkout.contactCenter')} · {brandingQuery.data?.contactPhone}
            </Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </AquaBackground>
  );
}

const createStyles = (colors: ReturnType<typeof useSawaaColors>) => StyleSheet.create({
  scroll: { paddingHorizontal: sawaaSpacing.lg, gap: sawaaSpacing.flow },
  title: { color: colors.ink[900], fontSize: sawaaType.heading.fontSize, lineHeight: sawaaType.heading.lineHeight, textAlign: 'center' },
  body: { color: colors.ink[500], fontSize: sawaaType.body.fontSize, lineHeight: sawaaType.body.lineHeight, textAlign: 'center' },
  card: { gap: sawaaSpacing.xs },
  label: { color: colors.ink[500], fontSize: sawaaType.micro.fontSize, lineHeight: sawaaType.micro.lineHeight, textAlign: 'right' },
  value: { color: colors.ink[900], fontSize: sawaaType.body.fontSize, lineHeight: sawaaType.body.lineHeight, textAlign: 'right' },
  amountBlock: { marginTop: sawaaSpacing.md, gap: sawaaSpacing.xs },
  amount: { color: colors.teal[700], fontSize: sawaaType.heading.fontSize, lineHeight: sawaaType.heading.lineHeight, textAlign: 'right' },
  contact: { color: colors.teal[700], fontSize: sawaaType.caption.fontSize, lineHeight: sawaaType.caption.lineHeight, textAlign: 'center' },
});
