import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { InitialsDisc } from '@/components/features/directory/InitialsDisc';
import { Tile } from '@/components/ui/Tile';
import { therapistDisplay } from '@/components/features/directory/TherapistCard';
import { resolveConfirmCatalogSelection } from '@/features/booking/confirm-catalog';
import { useCatalogDepartments, usePublicCatalog, useTherapists } from '@/hooks/queries';
import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { getSawaaRoles, sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useTheme } from '@/theme/useTheme';

interface BookingPractitionerTileProps {
  clinicId?: string;
  serviceId?: string;
  employeeId?: string;
  /** Duration of the chosen option; omitted until one is chosen. */
  durationMins?: number;
}

/** Only the selected practitioner's public image or initials may represent them. */
export function BookingPractitionerTile({ clinicId, serviceId, employeeId, durationMins }: BookingPractitionerTileProps) {
  const { t } = useTranslation();
  const dir = useDir();
  const { scheme } = useTheme();
  const { foreground, muted } = getSawaaRoles(scheme).feature;
  const therapistsQuery = useTherapists();
  const catalogQuery = usePublicCatalog(Boolean(serviceId));
  const departmentsQuery = useCatalogDepartments(Boolean(!clinicId && serviceId));

  const { service, directClinic } = useMemo(
    () => resolveConfirmCatalogSelection(catalogQuery.data, departmentsQuery.data, clinicId, serviceId),
    [catalogQuery.data, departmentsQuery.data, clinicId, serviceId],
  );
  const therapist = employeeId ? therapistsQuery.data?.find((entry) => entry.id === employeeId) : undefined;
  const name = therapist ? therapistDisplay(therapist, dir.isRTL, t('therapists.unknownName')).name : null;
  const serviceName = directClinic
    ? (dir.isRTL ? directClinic.nameAr : (directClinic.nameEn ?? directClinic.nameAr))
    : service ? (dir.isRTL ? service.nameAr : (service.nameEn ?? service.nameAr)) : null;
  const minutes = durationMins != null
    ? t('booking.minutes', { count: dir.isRTL ? durationMins.toLocaleString('ar-SA') : String(durationMins) })
    : null;
  const subtitle = [serviceName, minutes].filter(Boolean).join(' · ');
  const textBase = { color: foreground, textAlign: dir.textAlign, writingDirection: dir.writingDirection } as const;

  if (!name && !subtitle) return null;
  return (
    <Tile testID="booking-practitioner-tile" variant="feature" style={[styles.row, { flexDirection: dir.row }]}>
      {name ? <InitialsDisc name={name} uri={therapist?.publicImageUrl} size={60} /> : null}
      <View style={styles.details}>
        {name ? (
          <Text style={[styles.name, textBase, { fontFamily: getFontName(dir.locale, '700') }]}>{name}</Text>
        ) : null}
        {subtitle ? (
          <Text style={[styles.subtitle, textBase, { color: muted, fontFamily: getFontName(dir.locale, '600') }]}>{subtitle}</Text>
        ) : null}
      </View>
    </Tile>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', gap: sawaaSpacing.md },
  details: { flex: 1, minWidth: 0, gap: sawaaSpacing.xs },
  name: { fontSize: sawaaType.subheading.fontSize, lineHeight: sawaaType.subheading.lineHeight },
  subtitle: { fontSize: sawaaType.body.fontSize, lineHeight: sawaaType.body.lineHeight },
});
