import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { CalendarDays } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { FeatureAction, FeatureChip, featureStyles, useFeatureText } from './FeatureTileParts';
import { JoinVideoCallButton } from '@/components/features/JoinVideoCallButton';
import { Tile } from '@/components/ui/Tile';
import { formatDayMonth, formatDayWeekday, formatTimeOfDay } from '@/lib/session-format';
import { isPortalBookingLive, portalBookingEndInstant, portalBookingInstant } from '@/lib/portal-booking-time';
import { sawaaSpacing, withAlpha } from '@/theme/sawaa/tokens';
import type { DirState } from '@/hooks/useDir';
import type { PortalBookingRow } from '@/services/client/portal';

interface UpNextCardProps {
  loading: boolean;
  booking: PortalBookingRow | null;
  dir: DirState;
  f600: string;
  f700: string;
  /** Clock used to decide whether the session is live; defaults to the current time. */
  now?: number;
  /** The home query failed: the tile explains it and offers a retry. */
  error?: boolean;
  onRetry?: () => void;
}

/**
 * Deep-teal "next appointment" feature tile: status chip, start time as the numeral, practitioner,
 * service, date and delivery type, and one glass button to the appointment. Switches to a live state
 * with a join button while the session runs, and has a quiet variant when nothing is booked.
 */
export function UpNextCard({ loading, booking, dir: dirProp, now, error = false, onRetry }: UpNextCardProps) {
  const router = useRouter();
  const { t } = useTranslation();
  const text = useFeatureText(dirProp);
  const { dir, feature } = text;
  const iso = booking ? portalBookingInstant(booking) : null;

  if (loading) {
    return (
      <Tile variant="feature" padding={sawaaSpacing.md} style={[featureStyles.tile, featureStyles.loading]} testID="up-next-loading">
        <ActivityIndicator color={feature.foreground} />
      </Tile>
    );
  }

  if (error && !booking) {
    return (
      <Tile variant="feature" padding={sawaaSpacing.md} style={featureStyles.tile} testID="up-next-error">
        <View style={[featureStyles.topRow, { flexDirection: dir.row }]}>
          <Text style={text.kicker}>{t('home.upcomingAppointment')}</Text>
        </View>
        <Text style={text.title}>{t('home.sectionLoadError')}</Text>
        <View style={featureStyles.spacer} />
        {onRetry ? <FeatureAction label={t('common.retry')} onPress={onRetry} /> : null}
      </Tile>
    );
  }

  if (!booking || !iso) {
    return (
      <Tile variant="feature" padding={sawaaSpacing.md} style={featureStyles.tile} testID="up-next-empty">
        <View style={[featureStyles.topRow, { flexDirection: dir.row }]}>
          <Text style={text.kicker}>{t('home.upcomingAppointment')}</Text>
        </View>
        <View style={[featureStyles.iconDisc, { backgroundColor: withAlpha(feature.foreground, 0.14) }]}>
          <CalendarDays size={24} color={feature.muted} strokeWidth={1.75} />
        </View>
        <Text style={text.title}>{t('home.noUpcoming')}</Text>
        <Text style={text.meta}>{t('home.noUpcomingHint')}</Text>
      </Tile>
    );
  }

  const live = isPortalBookingLive(booking, now ?? Date.now());
  const endIso = portalBookingEndInstant(booking);
  const { weekday } = formatDayWeekday(iso, dir.isRTL)!;
  const { day, month } = formatDayMonth(iso, dir.isRTL)!;
  const time = formatTimeOfDay(iso, dir.isRTL)!;
  const endTime = endIso ? formatTimeOfDay(endIso, dir.isRTL) : null;
  const timeRange = endTime ? `${time} – ${endTime}` : time;
  const employeeName = booking.employee
    ? `${booking.employee.user.firstName} ${booking.employee.user.lastName}`.trim()
    : '';
  const serviceName = booking.service ? (dir.isRTL ? booking.service.nameAr : booking.service.nameEn || booking.service.nameAr) : '';
  const deliveryType = booking.deliveryType ?? booking.type;
  const isOnline = deliveryType === 'online';
  const delivery = isOnline ? t('home.online') : deliveryType === 'in_person' ? t('home.inPerson') : '';
  const status = booking.status?.toLowerCase();
  const statusLabel = status === 'pending' ? t('appointments.pending') : status === 'confirmed' || status === 'deposit_paid' ? t('appointments.confirmed') : '';
  const chipLabel = live ? t('home.liveNow') : statusLabel;
  const durationMins = booking.service?.duration
    ?? (endIso ? Math.max(1, Math.round((new Date(endIso).getTime() - new Date(iso).getTime()) / 60_000)) : 60);
  // Upcoming shows the date; live shows the running window.
  const whenLine = [live ? timeRange : `${weekday} ${day} ${month}`, delivery].filter(Boolean).join(' · ');
  const therapist = employeeName ? t('home.withTherapist', { name: employeeName }) : '';
  const detail = [serviceName, therapist, delivery].filter(Boolean).join(' · ');
  const a11yLabel = `${t('home.appointmentDetails')}. ${live ? t('home.liveLabel') : t('home.upcomingAppointment')}: ${weekday} ${day} ${month}, ${timeRange}. ${detail}`;

  return (
    <Tile variant="feature" padding={sawaaSpacing.md} style={featureStyles.tile} testID="up-next-feature">
      <View style={[featureStyles.topRow, { flexDirection: dir.row }]}>
        <Text style={text.kicker}>{live ? t('home.liveLabel') : t('home.upcomingAppointment')}</Text>
        {chipLabel ? <FeatureChip label={chipLabel} /> : null}
      </View>
      <Text style={text.numeral} numberOfLines={1} adjustsFontSizeToFit>{time}</Text>
      {employeeName ? <Text style={text.title} numberOfLines={1}>{employeeName}</Text> : null}
      {serviceName ? <Text style={text.body} numberOfLines={1}>{serviceName}</Text> : null}
      <Text style={text.meta} numberOfLines={1}>{whenLine}</Text>
      <View style={featureStyles.spacer} />
      {live && isOnline ? (
        <JoinVideoCallButton
          url={booking.zoomJoinUrl}
          scheduledAt={iso}
          durationMins={durationMins}
          status={booking.zoomMeetingStatus ?? null}
          isRTL={dir.isRTL}
          variant="join"
          fullWidth
        />
      ) : null}
      <FeatureAction
        label={t('home.appointmentDetails')}
        accessibilityLabel={a11yLabel}
        accessibilityHint={t('home.openAppointment')}
        onPress={() => router.push(`/(client)/appointment/${booking.id}`)}
      />
    </Tile>
  );
}
