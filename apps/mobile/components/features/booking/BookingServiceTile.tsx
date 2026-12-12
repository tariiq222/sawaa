import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';

import { Tile } from '@/components/ui/Tile';
import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { getGlassRecipe, sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useTheme } from '@/theme/useTheme';

interface BookingServiceTileProps {
  title: string;
  subtitle?: string | null;
  onPress: () => void;
  testID?: string;
}

/** One bookable service as a pressable frost tile. No price: it depends on the practitioner. */
export function BookingServiceTile({ title, subtitle, onPress, testID }: BookingServiceTileProps) {
  const dir = useDir();
  const { scheme } = useTheme();
  const recipe = getGlassRecipe('frost', scheme);
  const Forward = dir.isRTL ? ChevronLeft : ChevronRight;
  const text = { textAlign: dir.textAlign, writingDirection: dir.writingDirection } as const;
  return (
    <Tile
      variant="glass"
      padding={sawaaSpacing.lg}
      onPress={onPress}
      accessibilityLabel={title}
      testID={testID}
      style={[styles.tile, { flexDirection: dir.row }]}
    >
      <View style={styles.body}>
        <Text style={[styles.title, text, { color: recipe.foreground, fontFamily: getFontName(dir.locale, '700') }]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.subtitle, text, { color: recipe.foreground, fontFamily: getFontName(dir.locale, '400') }]}>{subtitle}</Text>
        ) : null}
      </View>
      <Forward size={18} color={recipe.foreground} strokeWidth={1.75} />
    </Tile>
  );
}

const styles = StyleSheet.create({
  tile: { minHeight: 64, alignItems: 'center', justifyContent: 'center', gap: sawaaSpacing.md },
  body: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontSize: sawaaType.subheading.fontSize, lineHeight: sawaaType.subheading.lineHeight },
  subtitle: { fontSize: sawaaType.body.fontSize, lineHeight: sawaaType.body.lineHeight },
});
