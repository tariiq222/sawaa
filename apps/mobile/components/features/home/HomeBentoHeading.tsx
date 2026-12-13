import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { getSawaaRoles, sawaaSpacing } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';
import { useTheme } from '@/theme/useTheme';

interface HomeBentoHeadingProps {
  title: string;
  /** Trailing action such as "عرض الكل"; omit for a plain heading. */
  actionLabel?: string;
  onActionPress?: () => void;
}

const TITLE_SIZE = 16;
const TITLE_LINE = 22;
const ACTION_SIZE = 13;

/** Section heading for the bento home: 16/22 bold title and an optional 44pt-high text action. */
export function HomeBentoHeading({ title, actionLabel, onActionPress }: HomeBentoHeadingProps) {
  const colors = useSawaaColors();
  const dir = useDir();
  const { scheme } = useTheme();
  const selection = getSawaaRoles(scheme).selection.fill;
  const text = { writingDirection: dir.writingDirection };
  return (
    <View style={[styles.row, { flexDirection: dir.row }]}>
      <Text accessibilityRole="header" style={[styles.title, text, { color: colors.ink[900], fontFamily: getFontName(dir.locale, '700'), textAlign: dir.textAlign }]}>
        {title}
      </Text>
      {actionLabel && onActionPress ? (
        <Pressable accessibilityRole="button" accessibilityLabel={actionLabel + ' — ' + title} onPress={onActionPress} hitSlop={8} style={styles.action}>
          <Text style={[styles.actionText, text, { color: selection, fontFamily: getFontName(dir.locale, '600') }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', justifyContent: 'space-between', gap: sawaaSpacing.sm, minHeight: TITLE_LINE },
  title: { flex: 1, minWidth: 0, fontSize: TITLE_SIZE, lineHeight: TITLE_LINE },
  action: { minHeight: 44, maxWidth: '45%', flexShrink: 1, justifyContent: 'center', marginVertical: -11 },
  actionText: { fontSize: ACTION_SIZE, lineHeight: 18 },
});
