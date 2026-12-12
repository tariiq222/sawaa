import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme/useTheme';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';
import { getGlassRecipe, sawaaRadius, sawaaSpacing, sawaaType } from '@/theme/sawaa';
import { useReducedTransparency } from '@/hooks/useA11y';
import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';

export type SegmentedOption<T extends string> = {
  value: T;
  label: string;
  /** Optional count shown beside the label, e.g. unread notifications. */
  badge?: string;
};

/**
 * Shared segmented control for in-page selectors. Appointments opt into the
 * lighter navigation appearance; settings and filters retain the default fill.
 */
export function GlassSegmented<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
}: {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
  /** Kept for compatibility: both appearances now render the same inset track. */
  appearance?: 'default' | 'navigation';
}) {
  const { theme, scheme } = useTheme();
  const colors = useSawaaColors();
  const dir = useDir();
  const f600 = getFontName(dir.locale, '600');
  const styles = createStyles(colors, size);
  // The track is the translucent `inset` pill; reduce-transparency swaps in its opaque fill.
  const reduceTransparency = useReducedTransparency();
  const inset = getGlassRecipe('inset', scheme);
  const railColor = reduceTransparency ? inset.opaque : inset.fill;
  const railBorder = (reduceTransparency ? inset.opaqueBorder : inset.border) ?? 'transparent';

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.track,
        { flexDirection: dir.row, backgroundColor: railColor, borderColor: railBorder },
      ]}
    >
        {options.map((option) => {
          const isActive = option.value === value;
          return (
            <Pressable
              key={option.value}
              onPress={() => {
                if (isActive) return;
                onChange(option.value);
              }}
              style={[styles.tab, { flexDirection: dir.row }, isActive && { backgroundColor: theme.colors.primarySelection }]}
              accessibilityRole="tab"
              accessibilityLabel={option.label}
              accessibilityState={{ selected: isActive }}
            >
              <Text
                style={[
                  styles.label,
                  {
                    fontFamily: f600,
                    writingDirection: dir.writingDirection,
                    color: isActive
                      ? theme.colors.primarySelectionForeground
                      : inset.foreground,
                  },
                ]}
              >
                {option.label}
              </Text>
              {option.badge !== undefined ? (
                <View
                  style={[
                    styles.badge,
                    {
                      backgroundColor: isActive
                        ? theme.colors.primarySelectionForeground
                        : theme.colors.surface,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.badgeText,
                      {
                        fontFamily: f600,
                        writingDirection: dir.writingDirection,
                        color: isActive ? theme.colors.primarySelection : colors.ink[500],
                      },
                    ]}
                  >
                    {option.badge}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
    </View>
  );
}

const createStyles = (colors: ReturnType<typeof useSawaaColors>, size: 'sm' | 'md') =>
  StyleSheet.create({
    // The rail carries its own surface: glass alone is invisible on a white card.
    track: {
      padding: sawaaSpacing.xs,
      gap: sawaaSpacing.xs,
      borderRadius: sawaaRadius.pill,
      borderWidth: StyleSheet.hairlineWidth,
    },
    tab: {
      flex: 1,
      minWidth: 0,
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: sawaaSpacing.xs,
      paddingVertical: sawaaSpacing.sm,
      paddingHorizontal: sawaaSpacing.md,
      borderRadius: sawaaRadius.pill,
      overflow: 'hidden',
    },
    label: {
      flexShrink: 1,
      minWidth: 0,
      textAlign: 'center',
      fontSize: size === 'md' ? sawaaType.body.fontSize : sawaaType.caption.fontSize,
      lineHeight: size === 'md' ? sawaaType.body.lineHeight : sawaaType.caption.lineHeight,
    },
    badge: {
      flexShrink: 0,
      minWidth: 18,
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: sawaaRadius.sm,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeText: { fontSize: sawaaType.micro.fontSize, lineHeight: sawaaType.micro.lineHeight },
  });
