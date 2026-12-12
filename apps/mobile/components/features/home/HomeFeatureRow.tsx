import React from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { PhotoTile } from '@/components/ui/PhotoTile';
import { sawaaPhotos } from '@/assets/photos';
import { useDir } from '@/hooks/useDir';
import { sawaaSpacing } from '@/theme/sawaa/tokens';

/**
 * First bento row: the feature tile beside a photo when the width allows.
 * The photo stretches to whatever height the feature tile reaches.
 */
export function HomeFeatureRow({ children }: { children: React.ReactNode }) {
  const dir = useDir();
  const { width, fontScale } = useWindowDimensions();
  // Keep an unbroken word column for long English titles and larger accessibility sizes.
  const showPhoto = width / Math.max(1, fontScale) >= (dir.isRTL ? 310 : 350);
  return (
    <View style={[styles.row, { flexDirection: dir.row }]}>
      <View style={styles.feature}>{children}</View>
      {showPhoto ? (
        <View style={styles.photo}>
          <PhotoTile source={sawaaPhotos.wellness} style={styles.photoFill} testID="home-feature-photo" />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: sawaaSpacing.bento, alignItems: 'stretch' },
  feature: { flex: 1.62, minWidth: 0 },
  photo: { flex: 1, minWidth: 0 },
  photoFill: { height: undefined, flex: 1 },
});
