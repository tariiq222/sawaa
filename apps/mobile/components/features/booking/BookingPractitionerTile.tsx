import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { PhotoTile } from '@/components/ui/PhotoTile';
import { sawaaPhotos } from '@/assets/photos';
import { therapistDisplay } from '@/components/features/directory/TherapistCard';
import { resolveConfirmCatalogSelection } from '@/features/booking/confirm-catalog';
import { useCatalogDepartments, usePublicCatalog, useTherapists } from '@/hooks/queries';
import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { GlassSurface } from '@/theme/sawaa/GlassSurface';
import { getGlassRecipe, sawaaRadius, sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useTheme } from '@/theme/useTheme';

const PHOTO_HEIGHT = 110;
const CHIP_INSET = 10;

interface BookingPractitionerTileProps {
  clinicId?: string;
  serviceId?: string;
  employeeId?: string;
  /** Duration of the chosen option; omitted until one is chosen. */
  durationMins?: number;
}

/**
 * Header tile of the time step: the bundled specialists photo with a glass chip
 * carrying the practitioner name and «service · duration». Reads the same cached
 * therapist and catalog queries as the confirm step.
 */
export function BookingPractitionerTile({ clinicId, serviceId, employeeId, durationMins }: BookingPractitionerTileProps) {
  const { t } = useTranslation();
  const dir = useDir();
  const { scheme } = useTheme();
  const foreground = getGlassRecipe('photoChip', scheme).foreground;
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

  return (
    <View testID="booking-practitioner-tile" style={styles.wrap}>
      <PhotoTile source={sawaaPhotos.specialists} height={PHOTO_HEIGHT} />
      {name || subtitle ? (
        <View pointerEvents="none" style={styles.overlay}>
          <GlassSurface recipe="photoChip" radius={sawaaRadius.chip} style={styles.chip}>
            <View style={styles.chipBody}>
              {name ? (
                <Text numberOfLines={1} style={[styles.name, textBase, { fontFamily: getFontName(dir.locale, '700') }]}>{name}</Text>
              ) : null}
              {subtitle ? (
                <Text numberOfLines={1} style={[styles.subtitle, textBase, { fontFamily: getFontName(dir.locale, '600') }]}>{subtitle}</Text>
              ) : null}
            </View>
          </GlassSurface>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { height: PHOTO_HEIGHT, borderRadius: sawaaRadius.tile, overflow: 'hidden' },
  overlay: { ...StyleSheet.absoluteFillObject, padding: CHIP_INSET, justifyContent: 'flex-end' },
  chip: { alignSelf: 'stretch' },
  chipBody: { paddingHorizontal: sawaaSpacing.lg - 2, paddingVertical: sawaaSpacing.sm },
  name: { fontSize: sawaaType.subheading.fontSize, lineHeight: sawaaType.subheading.lineHeight },
  subtitle: { fontSize: sawaaType.bodySm.fontSize, lineHeight: sawaaType.caption.lineHeight + 2 },
});
