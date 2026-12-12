import React from 'react';
import {
  Image, Pressable, StyleSheet, Text, View,
  type ImageSourcePropType, type StyleProp, type ViewStyle,
} from 'react-native';

import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { GlassSurface } from '@/theme/sawaa/GlassSurface';
import { getGlassRecipe, getSawaaRoles, sawaaRadius, sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useTheme } from '@/theme/useTheme';

const CHIP_INSET = 8;
const CHIP_MIN_HEIGHT = 32;

export interface PhotoTileProps {
  source?: ImageSourcePropType | null;
  /** Fixed height; ignored when `aspectRatio` is set. */
  height?: number;
  aspectRatio?: number;
  /** Name chip anchored at the bottom-start corner. */
  label?: string;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Full-bleed photo tile. Without a `source` it falls back to a deep teal tile showing the label. */
export function PhotoTile({
  source, height = 150, aspectRatio, label, onPress, accessibilityLabel, style, testID,
}: PhotoTileProps) {
  const dir = useDir();
  const { scheme } = useTheme();
  const roles = getSawaaRoles(scheme);
  const chipForeground = getGlassRecipe('photoChip', scheme).foreground;
  const labelFont = { fontFamily: getFontName(dir.locale, '600'), writingDirection: dir.writingDirection };

  const container: ViewStyle = {
    borderRadius: sawaaRadius.tile,
    overflow: 'hidden',
    backgroundColor: roles.feature.fill,
    ...(aspectRatio != null ? { aspectRatio } : { height }),
  };
  const body = (
    <>
      {source ? (
        <Image source={source} resizeMode="cover" style={StyleSheet.absoluteFill} accessible={false} />
      ) : null}
      {label ? (
        <View pointerEvents="none" style={[styles.overlay, { alignItems: dir.alignStart }]}>
          {source ? (
            <GlassSurface recipe="photoChip" radius={sawaaRadius.pill} style={styles.chip}>
              <View style={styles.chipBody}>
                <Text numberOfLines={1} style={[styles.chipText, labelFont, { color: chipForeground }]}>{label}</Text>
              </View>
            </GlassSurface>
          ) : (
            <Text numberOfLines={2} style={[styles.fallbackText, labelFont, { color: roles.feature.foreground, textAlign: dir.textAlign }]}>
              {label}
            </Text>
          )}
        </View>
      ) : null}
    </>
  );

  if (!onPress) {
    return (
      <View
        style={[container, style]}
        testID={testID}
        accessible={accessibilityLabel ? true : undefined}
        accessibilityLabel={accessibilityLabel}
      >
        {body}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      testID={testID}
      style={({ pressed }) => [container, style, pressed ? { opacity: 0.9 } : null]}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, padding: CHIP_INSET, justifyContent: 'flex-end' },
  chip: { maxWidth: '100%' },
  chipBody: { minHeight: CHIP_MIN_HEIGHT, paddingHorizontal: sawaaSpacing.md, justifyContent: 'center' },
  chipText: { fontSize: sawaaType.bodySm.fontSize, lineHeight: sawaaType.bodySm.lineHeight },
  fallbackText: {
    fontSize: sawaaType.subheading.fontSize, lineHeight: sawaaType.subheading.lineHeight, maxWidth: '100%',
  },
});
