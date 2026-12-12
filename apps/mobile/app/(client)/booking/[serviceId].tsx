import React, { useEffect, useMemo, useState } from 'react';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeInDown } from 'react-native-reanimated';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';
import { sawaaRadius, sawaaSpacing, sawaaType } from '@/theme/sawaa';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { BookingStepHeader } from '@/components/features/booking/BookingStepHeader';
import { DaySelector } from '@/components/features/booking/DaySelector';
import { TimeSlotsGrid } from '@/components/features/booking/TimeSlotsGrid';
import { BookingCta } from '@/components/features/booking/BookingCta';
import { BookingOptionsTile } from '@/components/features/booking/BookingOptionsTile';
import { BookingPractitionerTile } from '@/components/features/booking/BookingPractitionerTile';
import { BookingScreenFrame } from '@/components/features/booking/BookingScreenFrame';
import { BookingTile } from '@/components/features/booking/BookingTile';
import { useDir } from '@/hooks/useDir';
import { useAppSelector } from '@/hooks/use-redux';
import { useReduceMotion } from '@/hooks/useA11y';
import { getFontName } from '@/theme/fonts';
import { formatCurrencyAmount } from '@/lib/currency-display';
import { goBackOrHome } from '@/lib/navigation';
import { useBookingOptions } from '@/hooks/queries/useBookingOptions';
import { useBookingSlots } from '@/features/booking/use-booking-slots';
import {
  toMobileDeliveryType,
  type PractitionerBookingOption,
} from '@/features/booking/booking-options';
import { bookingStep } from '@/features/booking/booking-entry';
import { bookingStepPath } from '@/features/booking/guest-booking-flow';
/**
 * Step 1 of 2: duration, visit type and time on one page. The visitor picks a
 * priced option, availability loads for exactly that option, and the CTA
 * carries the full selection into the review + payment page.
 */
export default function BookingTypeScreen() {
  const colors = useSawaaColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { clinicId, serviceId, employeeId, branchId: branchParam, steps } = useLocalSearchParams<{
    clinicId?: string;
    serviceId: string;
    employeeId?: string;
    branchId?: string;
    steps?: string;
  }>();
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const dir = useDir();
  const reduceMotion = useReduceMotion();
  const signedIn = useAppSelector((state) => Boolean(state.auth.token));
  const f400 = getFontName(dir.locale, '400');
  const f500 = getFontName(dir.locale, '500');
  const f600 = getFontName(dir.locale, '600');
  const f700 = getFontName(dir.locale, '700');
  const optionsQuery = useBookingOptions(serviceId, employeeId);
  const options = optionsQuery.data?.options ?? [];
  const [selected, setSelected] = useState<PractitionerBookingOption | null>(null);
  const loading = optionsQuery.isLoading;
  const error = !serviceId || !employeeId || optionsQuery.isError ? t('common.errorDescription') : null;
  useEffect(() => { setSelected(null); }, [serviceId, employeeId]);
  const slots = useBookingSlots({
    serviceId,
    employeeId,
    branchId: branchParam,
    durationOptionId: selected?.durationOptionId,
    durationMins: selected ? String(selected.durationMins) : undefined,
    deliveryType: selected ? toMobileDeliveryType(selected.deliveryType) : undefined,
    enabled: Boolean(selected) && !loading && !error,
  });
  const formatMoney = (halalas: number, currency: string) => formatCurrencyAmount(halalas, currency, dir.isRTL);
  const choose = (opt: PractitionerBookingOption) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    slots.clearSelection();
    setSelected(opt);
  };
  const handleContinue = () => {
    if (!selected || !slots.selectedSlot || !slots.branchId) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push({
      pathname: bookingStepPath('confirm', signedIn),
      params: {
        clinicId,
        serviceId,
        employeeId: employeeId ?? '',
        branchId: slots.branchId,
        deliveryType: toMobileDeliveryType(selected.deliveryType),
        scheduledAt: slots.selectedSlot.startTime,
        durationOptionId: selected.durationOptionId,
        chargedPrice: String(selected.price),
        currency: selected.currency,
        ...(steps ? { steps } : {}),
      },
    });
  };
  const tzLabel = t('booking.yourLocalTime');
  const noOpenings = slots.availabilityByDate && !Object.values(slots.availabilityByDate).some(Boolean);
  return (
    <BookingScreenFrame
      footer={selected ? (
        <BookingCta
          selectedDay={slots.selectedDay}
          selectedSlot={slots.selectedSlot}
          chargedPrice={String(selected.price)}
          currency={selected.currency}
          onConfirm={handleContinue}
          dir={dir}
          f400={f400}
          f700={f700}
        />
      ) : null}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + sawaaSpacing.md, paddingBottom: insets.bottom + 220 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={reduceMotion ? undefined : FadeInDown.duration(500).easing(Easing.out(Easing.cubic))}>
          <BookingStepHeader {...bookingStep('time', steps)} phase="time" title={t('booking.chooseAppointment')} onBack={() => goBackOrHome(router, signedIn ? '/(client)/(tabs)/home' : '/(guest)/home')} />
        </Animated.View>

        <BookingPractitionerTile
          clinicId={clinicId}
          serviceId={serviceId}
          employeeId={employeeId}
          durationMins={selected?.durationMins}
        />

        {loading ? (
          <View style={styles.skeletonBlock}>
            <Skeleton height={84} radius={sawaaRadius.tile} />
            <Skeleton height={84} radius={sawaaRadius.tile} />
          </View>
        ) : error ? (
          <EmptyState
            icon="cloud-offline-outline"
            tone="danger"
            title={error}
            actionLabel={t('common.retry')}
            onAction={() => void optionsQuery.refetch()}
          />
        ) : options.length === 0 ? (
          <EmptyState icon="calendar-outline" title={t('booking.noOptionsAvailable')} />
        ) : (
          <>
            <Animated.View entering={reduceMotion ? undefined : FadeInDown.delay(120).duration(600).easing(Easing.out(Easing.cubic))}>
              <BookingOptionsTile options={options} selected={selected} onChoose={choose} formatMoney={formatMoney} />
            </Animated.View>

            {selected ? (
              <Animated.View
                entering={reduceMotion ? undefined : FadeInDown.delay(160).duration(600).easing(Easing.out(Easing.cubic))}
                style={styles.stack}
              >
                <BookingTile title={t('booking.day')}>
                  <DaySelector
                    days={slots.days}
                    dayIdx={slots.dayIdx}
                    availabilityByDate={slots.availabilityByDate}
                    onSelect={slots.setDayIdx}
                    dir={dir}
                    f500={f500}
                    f700={f700}
                  />
                  {slots.daysLoading ? (
                    <Text style={[styles.tz, { fontFamily: f400, textAlign: dir.textAlign }]}>
                      {t('booking.checkingAvailableDays')}
                    </Text>
                  ) : slots.daysError ? (
                    <EmptyState
                      icon="cloud-offline-outline"
                      tone="danger"
                      title={slots.daysError}
                      actionLabel={t('common.retry')}
                      onAction={slots.handleRetryDays}
                    />
                  ) : noOpenings ? (
                    <EmptyState
                      icon="calendar-outline"
                      title={t('booking.noOpenings30Days')}
                    />
                  ) : null}
                </BookingTile>

                {slots.dayIdx != null ? (
                  <BookingTile title={t('booking.time')}>
                    <Text style={[styles.tz, { fontFamily: f400, textAlign: dir.textAlign }]}>{tzLabel}</Text>
                    {slots.loading || slots.error || slots.slots.length > 0 ? (
                      <TimeSlotsGrid
                        loading={slots.loading}
                        error={slots.error}
                        slots={slots.slots}
                        selectedIdx={slots.slotIdx}
                        onSelect={slots.setSlotIdx}
                        dir={dir}
                        f500={f500}
                        f600={f600}
                        reduceMotion={reduceMotion}
                        onRetry={slots.handleRetry}
                      />
                    ) : null}
                  </BookingTile>
                ) : null}
              </Animated.View>
            ) : null}
          </>
        )}
      </ScrollView>
    </BookingScreenFrame>
  );
}

const createStyles = (colors: ReturnType<typeof useSawaaColors>) => StyleSheet.create({
  scroll: { paddingHorizontal: sawaaSpacing.lg, gap: sawaaSpacing.flow },
  stack: { gap: sawaaSpacing.flow },
  skeletonBlock: { gap: sawaaSpacing.flow },
  tz: { fontSize: sawaaType.caption.fontSize, lineHeight: sawaaType.caption.lineHeight, color: colors.ink[500] },
});
