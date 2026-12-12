import React from 'react';
import { StyleSheet, View } from 'react-native';

import { FEATURE_TILE_HEIGHT } from './FeatureTileParts';
import { PhotoTile } from '@/components/ui/PhotoTile';
import { sawaaPhotos } from '@/assets/photos';
import { useDir } from '@/hooks/useDir';
import { sawaaSpacing } from '@/theme/sawaa/tokens';

/**
 * First bento row: the feature tile (two thirds) beside a tall photo tile (one third).
 * The photo stretches to whatever height the feature tile reaches.
 */
export function HomeFeatureRow({ children }: { children: React.ReactNode }) {
  const dir = useDir();
  return (
    <View style={[styles.row, { flexDirection: dir.row }]}>
      <View style={styles.feature}>{children}</View>
      <View style={styles.photo}>
        <PhotoTile source={sawaaPhotos.wellness} style={styles.photoFill} testID="home-feature-photo" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: sawaaSpacing.bento, alignItems: 'stretch' },
  feature: { flex: 2, minWidth: 0 },
  photo: { flex: 1, minWidth: 0 },
  photoFill: { height: undefined, flex: 1, minHeight: FEATURE_TILE_HEIGHT },
});
