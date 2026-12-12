import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { PhotoTile } from '@/components/ui/PhotoTile';
import { Pill } from '@/components/ui/Pill';
import { clinicPhoto } from '@/assets/photos/clinicPhoto';
import { useDir } from '@/hooks/useDir';
import type { ClinicEntry } from '@/lib/clinics';
import { sawaaSpacing } from '@/theme/sawaa/tokens';

import { clinicDisplay } from './ClinicCard';

const PHOTO_HEIGHT = 116;

interface ClinicProfileHeaderProps {
  clinic: ClinicEntry;
  /** Kept for existing callers; the header is photo-led and no longer draws a placeholder glyph. */
  placeholderIcon?: LucideIcon;
}

/** Clinic profile header: photo tile with the name on a chip, real counts as pills under it. */
export function ClinicProfileHeader({ clinic }: ClinicProfileHeaderProps) {
  const { t } = useTranslation();
  const dir = useDir();
  const { name } = clinicDisplay(clinic, dir.isRTL);
  const pills = [
    ...(clinic.therapistCount > 1 ? [{ label: t('clinics.therapistsCount', { count: clinic.therapistCount }) }] : []),
    ...(clinic.serviceCount > 1 ? [{ label: t('clinics.servicesCount', { count: clinic.serviceCount }) }] : []),
  ];
  return (
    <View style={styles.wrap}>
      <PhotoTile source={clinicPhoto(clinic)} height={PHOTO_HEIGHT} label={name} accessibilityLabel={name} />
      {pills.length > 0 ? (
        <View style={[styles.pills, { flexDirection: dir.row }]}>
          {pills.map((pill) => <Pill key={pill.label} label={pill.label} />)}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: sawaaSpacing.md },
  pills: { flexWrap: 'wrap', gap: 6 },
});
