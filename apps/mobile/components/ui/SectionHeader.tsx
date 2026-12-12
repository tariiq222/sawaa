import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { getSawaaRoles, sawaaType } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';
import { useTheme } from '@/theme/useTheme';

interface SectionHeaderProps {
  title: string;
  /** Text of the trailing action, e.g. "view all". Omit for a plain heading. */
  actionLabel?: string;
  onActionPress?: () => void;
}

/** Section heading: 18 / 24 bold title with an optional 44pt-high trailing action. */
export function SectionHeader({ title, actionLabel, onActionPress }: SectionHeaderProps) {
  const colors = useSawaaColors();
  const dir = useDir();
  const { scheme } = useTheme();
  return (
    <View style={[styles.row, { flexDirection: dir.row }]}>
      <Text
        accessibilityRole="header"
        style={[styles.title, { color: colors.ink[900], fontFamily: getFontName(dir.locale, sawaaType.subheading.weight), textAlign: dir.textAlign, writingDirection: dir.writingDirection }]}
      >
        {title}
      </Text>
      {actionLabel && onActionPress ? (
        <Pressable accessibilityRole="button" onPress={onActionPress} style={styles.action} hitSlop={8}>
          <Text style={[styles.actionText, { color: getSawaaRoles(scheme).selection.fill, fontFamily: getFontName(dir.locale, '600'), writingDirection: dir.writingDirection }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: 8, alignItems: 'center', justifyContent: 'space-between' },
  title: { flex: 1, minWidth: 0, fontSize: sawaaType.subheading.fontSize, lineHeight: sawaaType.subheading.lineHeight },
  action: { minHeight: 44, maxWidth: '45%', flexShrink: 1, justifyContent: 'center' },
  actionText: { textAlign: 'center', fontSize: sawaaType.body.fontSize },
});
