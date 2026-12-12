import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react-native';

import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { getSawaaRoles, sawaaRadius, sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';
import { useTheme } from '@/theme/useTheme';

interface ServiceRowProps {
  title: string;
  subtitle?: string | null;
  onPress: () => void;
  /** `radio` rows pick a booking option and fill deep teal when chosen; `link` rows open a screen. */
  mode?: 'link' | 'radio';
  selected?: boolean;
  testID?: string;
}

/** One service / booking option. No price: it depends on the practitioner and is shown at the next step. */
export function ServiceRow({ title, subtitle, onPress, mode = 'link', selected = false, testID }: ServiceRowProps) {
  const colors = useSawaaColors();
  const { scheme } = useTheme();
  const dir = useDir();
  const roles = getSawaaRoles(scheme);
  const selection = roles.selection;
  const Forward = dir.isRTL ? ChevronLeft : ChevronRight;
  const chosen = mode === 'radio' && selected;
  const titleColor = chosen ? selection.foreground : colors.ink[900];
  const subtitleColor = chosen ? selection.foreground : colors.ink[500];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={mode === 'radio' ? 'radio' : 'button'}
      accessibilityState={mode === 'radio' ? { selected } : undefined}
      accessibilityLabel={title}
      testID={testID}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: chosen ? selection.fill : roles.surface },
        pressed ? { opacity: 0.85 } : null,
      ]}
    >
      <View style={[styles.row, { flexDirection: dir.row }]}>
        <View style={styles.body}>
          <Text style={[styles.title, { color: titleColor, fontFamily: getFontName(dir.locale, '700'), textAlign: dir.textAlign }]}>{title}</Text>
          {subtitle ? (
            <Text style={[styles.subtitle, { color: subtitleColor, fontFamily: getFontName(dir.locale, '400'), textAlign: dir.textAlign }]}>{subtitle}</Text>
          ) : null}
        </View>
        {mode === 'radio' ? (
          chosen ? <Check size={20} color={selection.foreground} strokeWidth={2.25} /> : <View style={styles.spacer} />
        ) : (
          <Forward size={18} color={colors.ink[500]} strokeWidth={1.75} />
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { minHeight: 64, justifyContent: 'center', padding: sawaaSpacing.lg, borderRadius: sawaaRadius.cell, overflow: 'hidden' },
  row: { alignItems: 'center', gap: sawaaSpacing.md },
  body: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontSize: sawaaType.subheading.fontSize, lineHeight: sawaaType.subheading.lineHeight },
  subtitle: { fontSize: sawaaType.body.fontSize, lineHeight: sawaaType.body.lineHeight },
  spacer: { width: 20 },
});
