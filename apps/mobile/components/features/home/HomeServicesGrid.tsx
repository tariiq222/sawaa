import React from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';

import { directoryPhoto } from '@/assets/photos/directoryPhoto';
import { InitialsDisc } from '@/components/features/directory/InitialsDisc';
import { PhotoTile } from '@/components/ui/PhotoTile';
import { Tile } from '@/components/ui/Tile';
import { useDir } from '@/hooks/useDir';
import type { DirectoryResult } from '@/lib/home-directory';
import { getFontName } from '@/theme/fonts';
import { sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';

/** Only the active category is mounted. A person is never represented by a stock face. */
export function HomeServicesGrid({ items, signedIn }: { items: DirectoryResult[]; signedIn: boolean }) {
  const router = useRouter();
  const dir = useDir();
  const colors = useSawaaColors();
  const { width, fontScale } = useWindowDimensions();
  const columns = width / Math.max(1, fontScale) < 300 ? 1 : width >= 760 && fontScale <= 1.2 ? 3 : 2;
  const rows = [];
  for (let i = 0; i < items.length; i += columns) rows.push(items.slice(i, i + columns));
  return (
    <View style={styles.grid} testID="home-results">
      {rows.map(row => (
        <View key={row[0].kind + row[0].id} style={[styles.row, { flexDirection: dir.row }]}>
          {row.map(item => {
            const key = item.kind + '-' + item.id;
            const onPress = () => router.push(signedIn ? item.route : item.guestRoute);
            const detail = item.detail?.trim() !== item.title.trim() ? item.detail?.trim() : '';
            if (item.kind === 'therapist') {
              return (
                <Tile key={key} testID={'home-item-' + key} onPress={onPress}
                  accessibilityLabel={[item.title, detail].filter(Boolean).join(', ')} style={styles.person}>
                  <InitialsDisc name={item.title} uri={item.imageUrl} size={62} />
                  <Text style={[styles.name, { color: colors.ink[900], fontFamily: getFontName(dir.locale, '700') }]}>{item.title}</Text>
                  {detail ? <Text style={[styles.subtitle, { color: colors.ink[700], fontFamily: getFontName(dir.locale, '400') }]}>{detail}</Text> : null}
                </Tile>
              );
            }
            return (
              <PhotoTile key={key} source={directoryPhoto(item)} height={Math.max(112, Math.ceil(86 * fontScale))}
                label={item.title} testID={'home-item-' + key} accessibilityLabel={item.title}
                style={styles.cell} onPress={onPress} />
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: sawaaSpacing.bento },
  row: { gap: sawaaSpacing.bento },
  cell: { flex: 1, minWidth: 0 },
  person: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', gap: sawaaSpacing.xs },
  name: { fontSize: 16, lineHeight: 23, textAlign: 'center' },
  subtitle: { fontSize: sawaaType.bodySm.fontSize, lineHeight: sawaaType.bodySm.lineHeight, textAlign: 'center' },
});
