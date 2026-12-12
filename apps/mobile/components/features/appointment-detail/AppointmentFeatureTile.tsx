import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { FeatureChip, featureStyles, useFeatureText } from '@/components/features/home/FeatureTileParts';
import { JoinVideoCallButton } from '@/components/features/JoinVideoCallButton';
import { Tile } from '@/components/ui/Tile';
import { sawaaSpacing } from '@/theme/sawaa/tokens';
import type { DirState } from '@/hooks/useDir';

interface JoinProps {
  url: string | null;
  scheduledAt: string;
  durationMins: number;
  status: 'PENDING' | 'CREATED' | 'FAILED' | 'CANCELLED' | null;
}

interface AppointmentFeatureTileProps {
  dir: DirState;
  status: string;
  statusLabel: string;
  /** Start time, or the "to be scheduled" copy. */
  timeLabel: string;
  therapistName: string;
  serviceName: string | null;
  /** Date and delivery type, already joined. */
  whenLine: string;
  /** Present only when the appointment has Zoom access; rendered inside the tile. */
  join: JoinProps | null;
}

/**
 * Deep-teal summary tile at the top of the appointment detail: status chip, time numeral,
 * practitioner, service and date, with the join button when the session is online.
 */
export function AppointmentFeatureTile({
  dir: dirProp, status, statusLabel, timeLabel, therapistName, serviceName, whenLine, join,
}: AppointmentFeatureTileProps) {
  const { t } = useTranslation();
  const text = useFeatureText(dirProp);
  const { dir } = text;
  return (
    <Tile variant="feature" padding={sawaaSpacing.md} style={styles.tile} testID="appointment-feature-tile">
      <View style={[featureStyles.topRow, styles.chipRow, { flexDirection: dir.row }]}>
        <FeatureChip status={status} label={statusLabel} />
      </View>
      <Text style={text.numeral} numberOfLines={1} adjustsFontSizeToFit>{timeLabel}</Text>
      <Text style={text.title}>{t('appointments.with', { name: therapistName })}</Text>
      {serviceName ? <Text testID="appointment-service-name" style={text.body}>{serviceName}</Text> : null}
      <Text style={text.meta}>{whenLine}</Text>
      {join ? (
        <View style={styles.join}>
          <JoinVideoCallButton
            url={join.url}
            scheduledAt={join.scheduledAt}
            durationMins={join.durationMins}
            status={join.status}
            isRTL={dir.isRTL}
            variant="join"
            fullWidth
            onFeature
          />
        </View>
      ) : null}
    </Tile>
  );
}

const styles = StyleSheet.create({
  tile: { gap: 2 },
  chipRow: { justifyContent: 'flex-end' },
  join: { marginTop: sawaaSpacing.md },
});
