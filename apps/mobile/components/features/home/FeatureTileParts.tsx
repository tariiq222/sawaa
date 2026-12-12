import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';

import { useDir, type DirState } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { GlassSurface } from '@/theme/sawaa/GlassSurface';
import { getGlassRecipe, getSawaaRoles, sawaaColors, sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useTheme } from '@/theme/useTheme';

/** Minimum height for client appointment tiles. */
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

// Solid accents with the same dark ink on deep teal in either appearance.
function featureStatusFill(status: string) {
  switch (status) {
    case 'cancelled':
    case 'expired':
    case 'no_show': return sawaaColors.accent.coral;
    case 'pending':
    case 'pending_group_fill':
    case 'awaiting_payment':
    case 'cancel_requested': return sawaaColors.accent.amber;
    case 'completed': return sawaaColors.accent.sky;
    case 'confirmed':
    case 'deposit_paid':
    case 'live': return sawaaColors.teal[300];
    default: return sawaaColors.teal[100];
  }
}

export function FeatureChip({ label, status }: { label: string; status: string }) {
  const dir = useDir();
  return (
    <View testID="appointment-status" style={[styles.chip, { backgroundColor: featureStatusFill(status) }]}>
      <Text style={[styles.chipText, { color: sawaaColors.ink[900], fontFamily: getFontName(dir.locale, '700'), writingDirection: dir.writingDirection }]}>{label}</Text>
    </View>
  );
}

/** Glass button inside the deep-teal tile (`onFeature` recipe), pinned to the tile bottom. */
export function FeatureAction({ label, onPress, accessibilityLabel, accessibilityHint, testID, icon }: {
  label: string; onPress: () => void; accessibilityLabel?: string; accessibilityHint?: string; testID?: string; icon?: React.ReactNode;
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
      <View style={[styles.actionBody, { flexDirection: dir.row }]}>
        {icon}
        <Text style={[styles.actionText, { color, fontFamily: getFontName(dir.locale, '700'), writingDirection: dir.writingDirection }]}>{label}</Text>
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
  chip: { flexShrink: 1, minHeight: CHIP_HEIGHT, paddingHorizontal: sawaaSpacing.sm + 2, borderRadius: CHIP_HEIGHT / 2, justifyContent: 'center' },
  chipText: { fontSize: sawaaType.caption.fontSize, lineHeight: CHIP_HEIGHT },
  action: { marginTop: sawaaSpacing.sm, minHeight: ACTION_HEIGHT },
  actionBody: { gap: 6, flexGrow: 1, minHeight: ACTION_HEIGHT, paddingVertical: sawaaSpacing.sm, alignItems: 'center', justifyContent: 'center', paddingHorizontal: sawaaSpacing.md },
  actionText: { flexShrink: 1, textAlign: 'center', fontSize: 14, lineHeight: 20 },
});
