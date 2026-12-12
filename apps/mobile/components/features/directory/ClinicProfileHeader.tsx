import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { PhotoTile } from '@/components/ui/PhotoTile';
import { Pill } from '@/components/ui/Pill';
import { servicePhotoSource } from '@/components/features/home/HomeServicesGrid';
import { useDir } from '@/hooks/useDir';
import type { ClinicEntry } from '@/lib/clinics';
import { sawaaSpacing } from '@/theme/sawaa/tokens';

import { clinicDisplay } from './ClinicCard';

const PHOTO_HEIGHT = 180;

interface ClinicProfileHeaderProps {
  clinic: ClinicEntry;
  /** Kept for existing callers; the header is photo-led and no longer draws a placeholder glyph. */
  placeholderIcon?: LucideIcon;
  /** Position of the clinic in the directory; picks the same bundled photo as the list when it has no image. */
  photoIndex?: number;
}

/** Clinic profile header: photo tile with the name on a chip, real counts as pills under it. */
export function ClinicProfileHeader({ clinic, photoIndex = 0 }: ClinicProfileHeaderProps) {
  const { t } = useTranslation();
  const dir = useDir();
  const { name } = clinicDisplay(clinic, dir.isRTL);
  const pills = [
    { label: t('clinics.therapistsCount', { count: clinic.therapistCount }) },
    ...(clinic.serviceCount > 0 ? [{ label: t('clinics.servicesCount', { count: clinic.serviceCount }) }] : []),
  ];
  return (
    <View style={styles.wrap}>
      <PhotoTile source={servicePhotoSource(clinic.imageUrl, photoIndex)} height={PHOTO_HEIGHT} label={name} accessibilityLabel={name} />
      <View style={[styles.pills, { flexDirection: dir.row }]}>
        {pills.map((pill) => <Pill key={pill.label} label={pill.label} />)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: sawaaSpacing.md },
  pills: { flexWrap: 'wrap', gap: 6 },
});
