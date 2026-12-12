import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { CalendarDays } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { FeatureAction, FeatureChip, featureStyles, useFeatureText } from './FeatureTileParts';
import { JoinVideoCallButton } from '@/components/features/JoinVideoCallButton';
import { AppButton } from '@/components/ui/AppButton';
import { STATUS_LABEL_MAP } from '@/lib/status-helpers';
import { Tile } from '@/components/ui/Tile';
import { formatDayMonth, formatDayWeekday, formatTimeOfDay } from '@/lib/session-format';
import { isPortalBookingLive, portalBookingEndInstant, portalBookingInstant } from '@/lib/portal-booking-time';
import { getFontName } from '@/theme/fonts';
import { sawaaSpacing, sawaaType, withAlpha } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';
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
  /** The home query failed: the tile (no data) or a row under it (cached data) explains it and offers a retry. */
  error?: boolean;
  /** Cached home data exists; defaults to whether there is a booking. */
  hasData?: boolean;
  onRetry?: () => void;
  retrying?: boolean;
}

/**
 * Deep-teal "next appointment" feature tile: status chip, start time as the numeral, practitioner,
 * service, date and delivery type, and one glass button to the appointment. Switches to a live state
 * with a join button while the session runs, and has a quiet variant when nothing is booked.
 */
export function UpNextCard(props: UpNextCardProps) {
  const hasData = props.hasData ?? props.booking !== null;
  const tile = <UpNextTile {...props} hasData={hasData} />;
  if (props.loading || !props.error || !hasData) return tile;
  return (
    <View style={styles.stack}>
      {tile}
      <LoadErrorRow dir={props.dir} onRetry={props.onRetry} retrying={props.retrying} />
    </View>
  );
}

/** Compact solid row shown under the tile when a refresh failed but cached data is on screen. */
function LoadErrorRow({ dir, onRetry, retrying }: Pick<UpNextCardProps, 'dir' | 'onRetry' | 'retrying'>) {
  const { t } = useTranslation();
  const colors = useSawaaColors();
  return (
    <Tile padding={sawaaSpacing.sm} testID="up-next-error-row">
      <View style={[styles.errorRow, { flexDirection: dir.row }]}>
        <Text style={[styles.errorText, { color: colors.ink[700], fontFamily: getFontName(dir.locale, '400'), textAlign: dir.textAlign, writingDirection: dir.writingDirection }]}>
          {t('home.sectionLoadError')}
        </Text>
        {onRetry ? (
          <AppButton size="sm" variant="soft" label={t('common.retry')} onPress={onRetry}
            loading={retrying} style={styles.retry} labelStyle={styles.retryText} />
        ) : null}
      </View>
    </Tile>
  );
}

function UpNextTile({ loading, booking, dir: dirProp, now, error = false, hasData = false, onRetry }: UpNextCardProps) {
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

  if (error && !hasData) {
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

  const status = booking.status?.toLowerCase();
  const live = (status === 'confirmed' || status === 'deposit_paid') && isPortalBookingLive(booking, now ?? Date.now());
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
  const statusKey = Object.hasOwn(STATUS_LABEL_MAP, status)
    ? STATUS_LABEL_MAP[status as keyof typeof STATUS_LABEL_MAP] : null;
  const statusLabel = statusKey ? t(statusKey) : '';
  const chipLabel = live ? t('home.liveNow') : statusLabel;
  const durationMins = booking.service?.duration
    ?? (endIso ? Math.max(1, Math.round((new Date(endIso).getTime() - new Date(iso).getTime()) / 60_000)) : 60);
  const whenLine = [live ? null : `${weekday} ${day} ${month}`, delivery].filter(Boolean).join(' · ');
  const therapist = employeeName ? t('home.withTherapist', { name: employeeName }) : '';
  const detail = [serviceName, therapist, delivery].filter(Boolean).join(' · ');
  const a11yLabel = `${t('home.appointmentDetails')}. ${live ? t('home.liveLabel') : t('home.upcomingAppointment')}: ${weekday} ${day} ${month}, ${timeRange}. ${detail}`;

  return (
    <Tile variant="feature" padding={sawaaSpacing.md} style={featureStyles.tile} testID="up-next-feature">
      <View style={[featureStyles.topRow, { flexDirection: dir.row }]}>
        <Text style={text.kicker}>{live ? t('home.liveLabel') : t('home.upcomingAppointment')}</Text>
        {chipLabel ? <FeatureChip status={live ? 'live' : status} label={chipLabel} /> : null}
      </View>
      <Text style={text.numeral} numberOfLines={1} adjustsFontSizeToFit>{timeRange}</Text>
      {employeeName ? <Text style={text.title} numberOfLines={1}>{employeeName}</Text> : null}
      {serviceName ? <Text style={text.body} numberOfLines={1}>{serviceName}</Text> : null}
      {whenLine ? <Text style={text.meta} numberOfLines={2}>{whenLine}</Text> : null}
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
          onFeature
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

const styles = StyleSheet.create({
  stack: { gap: sawaaSpacing.sm },
  errorRow: { alignItems: 'center', justifyContent: 'space-between', gap: sawaaSpacing.sm },
  errorText: { flex: 1, fontSize: sawaaType.bodySm.fontSize, lineHeight: sawaaType.bodySm.lineHeight },
  retry: { maxWidth: '60%', paddingHorizontal: sawaaSpacing.sm },
  retryText: { fontSize: sawaaType.body.fontSize, lineHeight: sawaaType.body.lineHeight },
});
