import React from 'react';
import { StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';

import { Tile } from '@/components/ui/Tile';
import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { getGlassRecipe, sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useTheme } from '@/theme/useTheme';

interface BookingTileProps {
  /** Short heading above the content, e.g. «اليوم». */
  title?: string;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Static frost tile that groups one booking choice (visit type, day, time) with its heading. */
export function BookingTile({ title, children, style, testID }: BookingTileProps) {
  const dir = useDir();
  const { scheme } = useTheme();
  const color = getGlassRecipe('frost', scheme).foreground;
  return (
    <Tile variant="glass" padding={sawaaSpacing.md} style={[styles.tile, style]} testID={testID}>
      {title ? (
        <Text
          accessibilityRole="header"
          style={[styles.title, {
            color,
            fontFamily: getFontName(dir.locale, '700'),
            textAlign: dir.textAlign,
            writingDirection: dir.writingDirection,
          }]}
        >
          {title}
        </Text>
      ) : null}
      {children}
    </Tile>
  );
}

const styles = StyleSheet.create({
  tile: { gap: sawaaSpacing.sm },
  title: { fontSize: sawaaType.body.fontSize, lineHeight: sawaaType.subheading.lineHeight },
});
