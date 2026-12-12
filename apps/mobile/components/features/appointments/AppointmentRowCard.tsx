import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { FeatureChip, useFeatureText } from '@/components/features/home/FeatureTileParts';
import { JoinVideoCallButton } from '@/components/features/JoinVideoCallButton';
import { DateBox } from '@/components/ui/DateBox';
import { StatusPill } from '@/components/ui/StatusPill';
import { Tile } from '@/components/ui/Tile';
import { useDir } from '@/hooks/useDir';
import { formatDayMonth, formatDayWeekday, formatTimeOfDay } from '@/lib/session-format';
import { STATUS_LABEL_MAP } from '@/lib/status-helpers';
import { getBookingServiceName } from '@/lib/booking-service-name';
import type { ClientBookingRow } from '@/services/client/bookings';
import { hasZoomMeetingAccess } from '@/types/booking-enums';
import { getFontName } from '@/theme/fonts';
import { sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';

interface AppointmentRowCardProps {
  booking: ClientBookingRow;
  onPress: () => void;
  /** Offer the join button (upcoming appointments only). Still hidden while video calls are off. */
  showJoin: boolean;
  /** The single most important appointment of the list: rendered as the deep-teal feature tile. */
  featured?: boolean;
}

/** Appointment tile of the appointments tab: date box, time, service, therapist, status and (when allowed) join. */
export function AppointmentRowCard({ booking: b, onPress, showJoin, featured = false }: AppointmentRowCardProps) {
  const colors = useSawaaColors();
  const dir = useDir();
  const text = useFeatureText(dir);
  const { t } = useTranslation();

  const therapistName = (dir.isRTL
    ? b.employee?.nameAr ?? b.employee?.nameEn
    : b.employee?.nameEn ?? b.employee?.nameAr) ?? '—';
  const serviceName = getBookingServiceName(b, dir.isRTL);
  const time = formatTimeOfDay(b.scheduledAt, dir.isRTL) ?? t('appointments.toBeScheduled');
  const statusKey = STATUS_LABEL_MAP[b.status];
  const statusLabel = statusKey ? t(statusKey) : '—';
  const dayMonth = formatDayMonth(b.scheduledAt, dir.isRTL);
  const dateText = dayMonth ? `${dayMonth.day} ${dayMonth.month}` : t('appointments.toBeScheduled');
  const weekday = formatDayWeekday(b.scheduledAt, dir.isRTL)?.weekday;
  const a11yLabel = [serviceName, t('appointments.cardA11y', { name: therapistName, date: dateText, time, status: statusLabel })].filter(Boolean).join(', ');
  const join = showJoin && hasZoomMeetingAccess(b) ? (
    <JoinVideoCallButton
      url={b.zoomJoinUrl ?? b.zoomLink ?? null}
      scheduledAt={b.scheduledAt}
      durationMins={b.durationMins}
      status={b.zoomMeetingStatus}
      isRTL={dir.isRTL}
      variant="join"
      fullWidth
      onFeature={featured}
    />
  ) : null;

  if (featured) {
    return (
      <Tile variant="feature" padding={sawaaSpacing.md} style={styles.card} testID="appointment-feature-tile">
        <Pressable
          onPress={onPress}
          style={styles.featureBody}
          accessibilityRole="button"
          accessibilityLabel={a11yLabel}
          accessibilityHint={t('a11y.cardOpenAppointment')}
          testID={`appt-${b.id}`}
        >
          <View style={[styles.featureTop, { flexDirection: dir.row }]}>
            <Text style={text.kicker}>{[t('appointments.upcoming'), weekday ? `${weekday} ${dateText}` : dateText].join(' · ')}</Text>
            <FeatureChip status={b.status} label={statusLabel} />
          </View>
          <Text style={text.numeral} numberOfLines={1} adjustsFontSizeToFit>{time}</Text>
          {serviceName ? <Text testID="appointment-service-name" style={text.title} numberOfLines={2}>{serviceName}</Text> : null}
          <Text style={text.meta} numberOfLines={1}>{t('appointments.with', { name: therapistName })}</Text>
        </Pressable>
        {join}
      </Tile>
    );
  }

  return (
    <Tile padding={sawaaSpacing.md} style={styles.card}>
      <Pressable
        onPress={onPress}
        style={[styles.top, { flexDirection: dir.row }]}
        accessibilityRole="button"
        accessibilityLabel={a11yLabel}
        accessibilityHint={t('a11y.cardOpenAppointment')}
        testID={`appt-${b.id}`}
      >
        <DateBox iso={b.scheduledAt} fallback={t('appointments.toBeScheduled')} />
        <View style={styles.mid}>
          <Text style={[styles.time, { color: colors.ink[900], fontFamily: getFontName(dir.locale, '700'), textAlign: dir.textAlign }]}>
            {time}
          </Text>
          {serviceName ? (
            <Text testID="appointment-service-name" style={[styles.name, { color: colors.ink[900], fontFamily: getFontName(dir.locale, '500'), textAlign: dir.textAlign }]}>
              {serviceName}
            </Text>
          ) : null}
          <Text style={[styles.name, { color: colors.ink[700], fontFamily: getFontName(dir.locale, '400'), textAlign: dir.textAlign }]}>
            {t('appointments.with', { name: therapistName })}
          </Text>
        </View>
        <StatusPill status={b.status} label={statusLabel} />
      </Pressable>
      {join}
    </Tile>
  );
}

const styles = StyleSheet.create({
  card: { gap: sawaaSpacing.md },
  top: { flexWrap: 'wrap', alignItems: 'center', gap: sawaaSpacing.md },
  mid: { flex: 1, minWidth: 0, gap: 2 },
  time: { fontSize: sawaaType.subheading.fontSize, lineHeight: sawaaType.subheading.lineHeight },
  name: { fontSize: sawaaType.body.fontSize, lineHeight: sawaaType.body.lineHeight },
  featureBody: { gap: 2 },
  featureTop: { alignItems: 'center', justifyContent: 'space-between', minHeight: 24, gap: sawaaSpacing.sm },
});
