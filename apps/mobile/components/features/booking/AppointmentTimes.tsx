import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { toMobileDeliveryType } from '@/features/booking/booking-options';
import { bookingStepPath } from '@/features/booking/guest-booking-flow';
import { useAppointmentTimes, type AppointmentContext } from '@/features/booking/use-appointment-times';
import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { sawaaRadius, sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';
import { BookingOptionsTile } from './BookingOptionsTile';
import { BookingTile } from './BookingTile';
import { DaySelector } from './DaySelector';

interface Props extends AppointmentContext {
  signedIn: boolean;
  clinicId?: string;
  steps?: string;
}

/** Only a tap on a quoted slot opens review. No booking or payment happens here. */
export function AppointmentTimes({ clinicId, serviceId, employeeId, branchId, signedIn, steps }: Props) {
  const router = useRouter();
  const { t } = useTranslation();
  const dir = useDir();
  const colors = useSawaaColors();
  const times = useAppointmentTimes({ serviceId, employeeId, branchId });
  const font = (weight: '400' | '500' | '700') => getFontName(dir.locale, weight);
  const error = (
    <EmptyState icon="cloud-offline-outline" tone="danger" title={t('common.errorDescription')}
      actionLabel={t('common.retry')} onAction={times.retry} />
  );
  if (times.failed) return error;
  const progress = (label: string) => (
    <Text accessibilityLiveRegion="polite" style={[styles.hint, { color: colors.ink[500], fontFamily: font('400'), textAlign: dir.textAlign }]}>
      {label}
    </Text>
  );
  if (times.loading) return (
    <View style={styles.stack}>
      {progress(t('booking.loadingTimes'))}
      <Skeleton height={120} radius={sawaaRadius.tile} />
    </View>
  );
  if (times.noOptions) return <EmptyState icon="calendar-outline" title={t('booking.noOptionsAvailable')} />;

  // Slot dates are Riyadh calendar days. DaySelector formats local calendar fields.
  const days = times.dates.map(date => new Date(date + 'T12:00:00'));
  const pending = times.daysPending || times.groups.some(group => group.loading);
  const failedGroups = times.groups.filter(group => group.failed);
  const retryFailed = () => {
    if (times.daysFailed) times.retry();
    failedGroups.forEach(group => group.retry());
  };
  return (
    <View style={styles.stack}>
      {times.canFilterDelivery ? (
        <View style={[styles.filters, { flexDirection: dir.row }]}>
          {(['ALL', 'IN_PERSON', 'ONLINE'] as const).map(mode => (
            <Chip key={mode} label={t('booking.deliveryFilter.' + mode)}
              selected={times.deliveryFilter === mode} onPress={() => times.selectDelivery(mode)} />
          ))}
        </View>
      ) : null}
      {times.daysFailed || failedGroups.length > 0 ? (
        <EmptyState icon="cloud-offline-outline" tone="danger" title={t('common.errorDescription')}
          actionLabel={t('common.retry')} onAction={retryFailed} />
      ) : null}
      {times.date ? (
        <BookingTile>
          <DaySelector
            title={t('booking.availableTimes')}
            days={days}
            dayIdx={times.dates.indexOf(times.date)}
            onSelect={index => times.chooseDay(times.dates[index])}
            dir={dir}
            f500={font('500')}
            f700={font('700')}
          />
          <Text style={[styles.hint, { color: colors.ink[500], fontFamily: font('400'), textAlign: dir.textAlign }]}>
            {t('booking.reviewTimeHint')}
          </Text>
        </BookingTile>
      ) : !times.daysFailed ? (
        <EmptyState icon="calendar-outline" title={t('booking.noOpenings30Days')} />
      ) : null}
      {pending ? progress(t(times.groups.some(group => group.slots.length > 0)
        ? 'booking.loadingMoreTimes' : 'booking.loadingTimes')) : null}
      {times.groups.length > 0 ? (
        <BookingOptionsTile
          key={JSON.stringify([times.branchId, employeeId, serviceId, times.deliveryFilter, times.date])}
          groups={times.groups}
          showPrice={times.showPrice}
          showDuration={times.showDuration}
          incomplete={pending || times.daysFailed || failedGroups.length > 0}
          onSelectTime={() => { if (times.date) times.chooseDay(times.date); }}
          onReview={({ slot, option }) => {
            if (!times.branchId) return;
            router.push({
              pathname: bookingStepPath('confirm', signedIn),
              params: {
                ...(clinicId ? { clinicId } : {}),
                employeeId, serviceId, branchId: times.branchId,
                scheduledAt: slot.startTime,
                durationOptionId: option.durationOptionId,
                deliveryType: toMobileDeliveryType(option.deliveryType),
                chargedPrice: String(option.price), currency: option.currency,
                ...(steps ? { steps } : {}),
              },
            });
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  filters: { flexWrap: 'wrap', gap: sawaaSpacing.sm, justifyContent: 'center' },
  stack: { gap: sawaaSpacing.bento },
  hint: { fontSize: sawaaType.bodySm.fontSize, lineHeight: sawaaType.bodySm.lineHeight },
});
