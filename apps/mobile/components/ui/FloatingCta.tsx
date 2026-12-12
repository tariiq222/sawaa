import React from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '@/components/ui/AppButton';
import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { GlassSurface } from '@/theme/sawaa/GlassSurface';
import { getGlassRecipe, sawaaRadius, sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useTheme } from '@/theme/useTheme';

const SIDE_MARGIN = 12;
const MIN_BOTTOM = 10;

export interface FloatingCtaSummary {
  /** e.g. «المبلغ» */
  label: string;
  /** e.g. the formatted amount */
  value: string;
}

export interface FloatingCtaSecondaryAction {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}

export interface FloatingCtaProps {
  children: React.ReactNode;
  onHeightChange?: (height: number) => void;
  /** Label and value row above the primary action. */
  summary?: FloatingCtaSummary;
  /** Text button below the primary action. */
  secondaryAction?: FloatingCtaSecondaryAction;
}

/**
 * Floating bottom action sheet for tab-bar-less screens: a live `frost` glass
 * sheet holding an optional summary row, the primary action (the children) and
 * an optional secondary text button. Render it outside any `BlurTarget`, and
 * reserve its measured height plus spacing in the screen's ScrollView.
 */
export function FloatingCta({ children, onHeightChange, summary, secondaryAction }: FloatingCtaProps) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const dir = useDir();
  const { scheme } = useTheme();
  const foreground = getGlassRecipe('frost', scheme).foreground;
  return (
    <View testID="floating-cta" pointerEvents="box-none"
      style={[styles.wrap, { maxHeight: (height - insets.top) / 2, paddingBottom: Math.max(insets.bottom, MIN_BOTTOM) }]}
      onLayout={({ nativeEvent }) => {
        const height = nativeEvent.layout.height;
        if (Number.isFinite(height) && height > 0) onHeightChange?.(height);
      }}>
      <GlassSurface recipe="frost" live radius={sawaaRadius.tile} style={styles.sheet}>
        <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          {summary ? (
            <View style={[styles.summary, { flexDirection: dir.row }]}>
              <Text style={[styles.summaryLabel, { color: foreground, fontFamily: getFontName(dir.locale, '500'), writingDirection: dir.writingDirection }]}>
                {summary.label}
              </Text>
              <Text style={[styles.summaryValue, { color: foreground, fontFamily: getFontName(dir.locale, '700'), writingDirection: dir.writingDirection }]}>
                {summary.value}
              </Text>
            </View>
          ) : null}
          {children}
          {secondaryAction ? (
            <AppButton variant="secondary" tone="neutral" size="sm" label={secondaryAction.label}
              onPress={secondaryAction.onPress} disabled={secondaryAction.disabled} testID={secondaryAction.testID} />
          ) : null}
        </ScrollView>
      </GlassSurface>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', start: 0, end: 0, bottom: 0, paddingHorizontal: SIDE_MARGIN },
  sheet: { flexShrink: 1 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { padding: sawaaSpacing.md, gap: sawaaSpacing.sm },
  summary: { alignItems: 'center', justifyContent: 'space-between', minHeight: 24, paddingHorizontal: 6 },
  summaryLabel: { fontSize: sawaaType.body.fontSize, lineHeight: sawaaType.body.lineHeight },
  summaryValue: { fontSize: sawaaType.subheading.fontSize, lineHeight: sawaaType.subheading.lineHeight },
});
