import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { PhotoTile } from '@/components/ui/PhotoTile';
import { Pill } from '@/components/ui/Pill';
import { Tile } from '@/components/ui/Tile';
import { servicePhotoSource } from '@/components/features/home/HomeServicesGrid';
import { useDir } from '@/hooks/useDir';
import type { ClinicEntry } from '@/lib/clinics';
import { getFontName } from '@/theme/fonts';
import { sawaaRadius, sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';

const PHOTO_HEIGHT = 140;

/** Localised clinic name and short description. */
export function clinicDisplay(clinic: ClinicEntry, isRTL: boolean) {
  const name = isRTL ? clinic.nameAr : (clinic.nameEn ?? clinic.nameAr);
  const description = (isRTL ? clinic.descriptionAr : (clinic.descriptionEn ?? clinic.descriptionAr)) ?? null;
  return { name, description };
}

/** Case-insensitive search over a clinic's Arabic and English names. */
export function filterClinics(clinics: readonly ClinicEntry[], query: string): ClinicEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...clinics];
  return clinics.filter((clinic) =>
    clinic.nameAr.toLowerCase().includes(q) || (clinic.nameEn ?? '').toLowerCase().includes(q));
}

/**
 * Photo-led clinic card: the clinic's own image (else a bundled photo picked by
 * `photoIndex`) with the name on a chip, and a solid caption under it holding the
 * description and the real practitioner and service counts.
 */
export function ClinicCard({ clinic, onPress, photoIndex = 0 }: { clinic: ClinicEntry; onPress: () => void; photoIndex?: number }) {
  const { t } = useTranslation();
  const dir = useDir();
  const colors = useSawaaColors();
  const Forward = dir.isRTL ? ChevronLeft : ChevronRight;
  const { name, description } = clinicDisplay(clinic, dir.isRTL);
  const pills = [
    { label: t('clinics.therapistsCount', { count: clinic.therapistCount }) },
    ...(clinic.serviceCount > 0 ? [{ label: t('clinics.servicesCount', { count: clinic.serviceCount }) }] : []),
  ];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${pills.map((pill) => pill.label).join(', ')}`}
      testID={`clinic-${clinic.id}`}
      style={styles.card}
    >
      <PhotoTile source={servicePhotoSource(clinic.imageUrl, photoIndex)} height={PHOTO_HEIGHT} label={name} />
      <Tile padding={sawaaSpacing.md} style={styles.caption}>
        <View style={[styles.row, { flexDirection: dir.row }]}>
          <View style={styles.body}>
            {description ? (
              <Text numberOfLines={2} style={[styles.description, { color: colors.ink[700], fontFamily: getFontName(dir.locale, '400'), textAlign: dir.textAlign }]}>
                {description}
              </Text>
            ) : null}
            <View style={[styles.pills, { flexDirection: dir.row }]}>
              {pills.map((pill) => <Pill key={pill.label} label={pill.label} />)}
            </View>
          </View>
          <Forward size={18} color={colors.ink[500]} strokeWidth={1.75} />
        </View>
      </Tile>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { gap: sawaaSpacing.bento },
  caption: { borderRadius: sawaaRadius.cell },
  row: { alignItems: 'center', gap: sawaaSpacing.md },
  body: { flex: 1, minWidth: 0, gap: 6 },
  description: { fontSize: sawaaType.bodySm.fontSize, lineHeight: sawaaType.bodySm.lineHeight },
  pills: { flexWrap: 'wrap', gap: 6 },
});
