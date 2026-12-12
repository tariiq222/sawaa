import React from 'react';
import { StyleSheet, Text, View, type TextStyle } from 'react-native';
import { Check } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { GlassSurface } from '@/theme/sawaa/GlassSurface';
import {
  getGlassRecipe, getSawaaColors, getSawaaRoles, sawaaSpacing, sawaaType,
} from '@/theme/sawaa/tokens';
import { useTheme } from '@/theme/useTheme';

const HEIGHT = 34;
const GAP = 6;

export interface StepIndicatorProps {
  labels: string[];
  /** 0-based index of the current step. */
  current: number;
}

type StepState = 'done' | 'current' | 'upcoming';

/** Row of pill segments: done (deep teal + check), current (tinted glass), upcoming (solid). */
export function StepIndicator({ labels, current }: StepIndicatorProps) {
  const { t } = useTranslation();
  const dir = useDir();
  const { scheme } = useTheme();
  const roles = getSawaaRoles(scheme);
  const colors = getSawaaColors(scheme);
  const secondary = colors.ink[500];
  const currentInk = getGlassRecipe('tinted', scheme).foreground;

  const textBase: TextStyle = {
    fontSize: sawaaType.bodySm.fontSize,
    lineHeight: sawaaType.bodySm.lineHeight,
    writingDirection: dir.writingDirection,
    flexShrink: 1,
    minWidth: 0,
  };

  return (
    <View style={[styles.row, { flexDirection: dir.row }]}>
      {labels.map((label, index) => {
        const state: StepState = index < current ? 'done' : index === current ? 'current' : 'upcoming';
        const color = state === 'done' ? colors.teal[700] : state === 'current' ? currentInk : secondary;
        const text = (
          <Text
            numberOfLines={1}
            style={[textBase, { color, fontFamily: getFontName(dir.locale, state === 'upcoming' ? '600' : '700') }]}
          >
            {label}
          </Text>
        );
        const a11yLabel = t(
          state === 'done' ? 'a11y.stepDone' : state === 'current' ? 'a11y.stepCurrent' : 'a11y.stepUpcoming',
          { label },
        );
        const common = {
          accessible: true,
          accessibilityLabel: a11yLabel,
          accessibilityState: { selected: state === 'current' },
          testID: `step-${index}`,
        } as const;

        if (state === 'current') {
          return (
            <GlassSurface
              key={`${index}-${label}`}
              recipe="tinted"
              radius={HEIGHT / 2}
              {...common}
              style={[styles.segment, styles.content, { flexDirection: dir.row }]}
            >
              {text}
            </GlassSurface>
          );
        }
        return (
          <View
            key={`${index}-${label}`}
            {...common}
            style={[
              styles.segment, styles.content,
              { flexDirection: dir.row, backgroundColor: state === 'done' ? colors.teal[50] : roles.surface },
            ]}
          >
            {state === 'done' ? <Check size={14} color={color} strokeWidth={2.5} /> : null}
            {text}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: GAP, height: HEIGHT },
  segment: { flex: 1, height: HEIGHT, borderRadius: HEIGHT / 2 },
  content: {
    alignItems: 'center', justifyContent: 'center', gap: sawaaSpacing.xs + 2, paddingHorizontal: sawaaSpacing.sm,
  },
});
