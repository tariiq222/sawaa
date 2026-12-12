import React from 'react';
import { StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { HomeBentoHeading } from './HomeBentoHeading';
import { sawaaPhotos, type SawaaPhotoKey } from '@/assets/photos';
import { PhotoTile } from '@/components/ui/PhotoTile';
import { useClinics } from '@/hooks/queries';
import { useAppSelector } from '@/hooks/use-redux';
import { useDir } from '@/hooks/useDir';
import { sawaaSpacing } from '@/theme/sawaa/tokens';

const TILE_HEIGHT = 106;
/** Bundled photos used, in turn, for clinics that have no image of their own. */
const FALLBACK_PHOTOS: readonly SawaaPhotoKey[] = ['change', 'happiness', 'growth', 'support'];

/** Photo for the tile at `index`: the clinic's own image, else a bundled photo picked by position. */
export function servicePhotoSource(imageUrl: string | null | undefined, index: number): ImageSourcePropType {
  if (imageUrl) return { uri: imageUrl };
  return sawaaPhotos[FALLBACK_PHOTOS[index % FALLBACK_PHOTOS.length]];
}

/** "الخدمات": two-column grid of clinic photo tiles with a name chip; each tile opens its clinic. */
export function HomeServicesGrid() {
  const router = useRouter();
  const dir = useDir();
  const { t } = useTranslation();
  const signedIn = useAppSelector((state) => Boolean(state.auth.token));
  const clinics = useClinics().data ?? [];
  if (clinics.length === 0) return null;
  const rows: (typeof clinics)[] = [];
  for (let i = 0; i < clinics.length; i += 2) rows.push(clinics.slice(i, i + 2));
  return (
    <View style={styles.section}>
      <HomeBentoHeading
        title={t('home.services')}
        actionLabel={t('home.seeAll')}
        onActionPress={() => router.push(signedIn ? '/(client)/clinics' : '/public-list/clinics')}
      />
      <View style={styles.grid}>
        {rows.map((row, rowIndex) => (
          <View key={row[0].id} style={[styles.row, { flexDirection: dir.row }]}>
            {row.map((clinic, column) => {
              const name = dir.isRTL ? clinic.nameAr : clinic.nameEn ?? clinic.nameAr;
              return (
                <PhotoTile
                  key={clinic.id}
                  source={servicePhotoSource(clinic.imageUrl, rowIndex * 2 + column)}
                  height={TILE_HEIGHT}
                  label={name}
                  accessibilityLabel={name}
                  style={styles.cell}
                  onPress={() => router.push({ pathname: signedIn ? '/(client)/clinic/[id]' : '/public-clinic/[id]', params: { id: clinic.id } })}
                />
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 6 },
  grid: { gap: sawaaSpacing.bento },
  row: { gap: sawaaSpacing.bento },
  cell: { flex: 1, minWidth: 0 },
});
