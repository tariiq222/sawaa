import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';

import { useDir, type DirState } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { GlassSurface } from '@/theme/sawaa/GlassSurface';
import { getGlassRecipe, getSawaaRoles, sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useTheme } from '@/theme/useTheme';

/** Height of the deep-teal feature tile and of the photo tile beside it. */
export const FEATURE_TILE_HEIGHT = 200;
const ACTION_HEIGHT = 44;
const CHIP_HEIGHT = 22;

/** Text styles shared by the feature tile variants (appointment, empty, guest). */
export function useFeatureText(dirOverride?: DirState) {
  const contextDir = useDir();
  const dir = dirOverride ?? contextDir;
  const { scheme } = useTheme();
  const feature = getSawaaRoles(scheme).feature;
  const base = { writingDirection: dir.writingDirection, textAlign: dir.textAlign } as const;
  const font = (weight: '400' | '600' | '700') => ({ fontFamily: getFontName(dir.locale, weight) });
  return {
    dir,
    feature,
    kicker: [styles.kicker, base, font('600'), { color: feature.muted }] as StyleProp<TextStyle>,
    numeral: [styles.numeral, base, font('700'), { color: feature.foreground }] as StyleProp<TextStyle>,
    title: [styles.title, base, font('700'), { color: feature.foreground }] as StyleProp<TextStyle>,
    body: [styles.body, base, font('400'), { color: feature.foreground }] as StyleProp<TextStyle>,
    meta: [styles.meta, base, font('400'), { color: feature.muted }] as StyleProp<TextStyle>,
  };
}

/** Small mint status chip at the logical end of the tile's first row. */
export function FeatureChip({ label }: { label: string }) {
  const { scheme } = useTheme();
  const dir = useDir();
  const action = getSawaaRoles(scheme).action;
  return (
    <View style={[styles.chip, { backgroundColor: action.fill }]}>
      <Text style={[styles.chipText, { color: action.foreground, fontFamily: getFontName(dir.locale, '700'), writingDirection: dir.writingDirection }]}>{label}</Text>
    </View>
  );
}

/** Glass button inside the deep-teal tile (`onFeature` recipe), pinned to the tile bottom. */
export function FeatureAction({ label, onPress, accessibilityLabel, accessibilityHint, testID }: {
  label: string; onPress: () => void; accessibilityLabel?: string; accessibilityHint?: string; testID?: string;
}) {
  const { scheme } = useTheme();
  const dir = useDir();
  const color = getGlassRecipe('onFeature', scheme).foreground;
  return (
    <GlassSurface
      recipe="onFeature"
      radius={ACTION_HEIGHT / 2}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      testID={testID}
      style={styles.action}
    >
      <View style={styles.actionBody}>
        <Text numberOfLines={1} style={[styles.actionText, { color, fontFamily: getFontName(dir.locale, '700'), writingDirection: dir.writingDirection }]}>{label}</Text>
      </View>
    </GlassSurface>
  );
}

export const featureStyles = StyleSheet.create({
  tile: { minHeight: FEATURE_TILE_HEIGHT, gap: 2 },
  topRow: { alignItems: 'center', justifyContent: 'space-between', minHeight: 24, gap: sawaaSpacing.sm },
  spacer: { flex: 1, minHeight: sawaaSpacing.sm },
  loading: { alignItems: 'center', justifyContent: 'center' },
  iconDisc: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginTop: sawaaSpacing.xs, marginBottom: sawaaSpacing.sm },
});

const styles = StyleSheet.create({
  kicker: { flex: 1, fontSize: sawaaType.caption.fontSize, lineHeight: sawaaType.caption.lineHeight },
  numeral: { fontSize: sawaaType.tileNumeral.fontSize, lineHeight: sawaaType.tileNumeral.lineHeight },
  title: { fontSize: 15, lineHeight: 20 },
  body: { fontSize: sawaaType.bodySm.fontSize, lineHeight: 18 },
  meta: { fontSize: sawaaType.caption.fontSize, lineHeight: sawaaType.caption.lineHeight },
  chip: { minHeight: CHIP_HEIGHT, paddingHorizontal: sawaaSpacing.sm + 2, borderRadius: CHIP_HEIGHT / 2, justifyContent: 'center' },
  chipText: { fontSize: sawaaType.caption.fontSize, lineHeight: CHIP_HEIGHT },
  action: { marginTop: sawaaSpacing.sm, height: ACTION_HEIGHT },
  actionBody: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: sawaaSpacing.md },
  actionText: { fontSize: 14, lineHeight: 20 },
});
