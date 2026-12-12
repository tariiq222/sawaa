import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { FeatureChip, featureStyles, useFeatureText } from '@/components/features/home/FeatureTileParts';
import { Tile } from '@/components/ui/Tile';
import { sawaaSpacing } from '@/theme/sawaa/tokens';

interface EmployeeAppointmentFeatureTileProps {
  statusLabel: string;
  /** Start time. */
  timeLabel: string;
  /** Date line shown above the time. */
  dateLabel: string;
  clientName: string;
  /** Service, delivery type and duration, already joined. */
  metaLine: string;
  /** The existing host/join action; rendered at the bottom of the tile. */
  action?: React.ReactNode;
}

/** Deep-teal summary tile at the top of the staff appointment screen. */
export function EmployeeAppointmentFeatureTile({
  statusLabel, timeLabel, dateLabel, clientName, metaLine, action,
}: EmployeeAppointmentFeatureTileProps) {
  const text = useFeatureText();
  return (
    <Tile variant="feature" padding={sawaaSpacing.md} style={styles.tile} testID="employee-appointment-feature-tile">
      <View style={[featureStyles.topRow, { flexDirection: text.dir.row }]}>
        <Text style={text.kicker} numberOfLines={1}>{dateLabel}</Text>
        <FeatureChip label={statusLabel} />
      </View>
      <Text style={[text.numeral, { writingDirection: 'ltr' }]} numberOfLines={1} adjustsFontSizeToFit>{timeLabel}</Text>
      <Text style={text.title} numberOfLines={2}>{clientName}</Text>
      {metaLine ? <Text style={text.meta}>{metaLine}</Text> : null}
      {action ? <View style={styles.action}>{action}</View> : null}
    </Tile>
  );
}

const styles = StyleSheet.create({
  tile: { gap: 2 },
  action: { marginTop: sawaaSpacing.md },
});
