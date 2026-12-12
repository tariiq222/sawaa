import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BackButton } from '@/components/ui/BackButton';
import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';

interface ScreenHeaderProps {
  title: string;
  onBack: () => void;
  /** Optional control on the logical end edge. */
  end?: React.ReactNode;
  /** Real backdrop blur on the back button, for screens that scroll beneath the header. */
  live?: boolean;
}

/**
 * Header for pushed screens: glass back button on the start edge, then a
 * start-aligned flow title. Tab-root screens use a large title and have no back button.
 */
export function ScreenHeader({ title, onBack, end, live }: ScreenHeaderProps) {
  const colors = useSawaaColors();
  const dir = useDir();
  return (
    <View style={[styles.row, { flexDirection: dir.row }]}>
      <BackButton onPress={onBack} live={live} style={styles.slot} />
      <Text
        accessibilityRole="header"
        numberOfLines={2}
        style={[styles.title, {
          color: colors.ink[900],
          fontFamily: getFontName(dir.locale, sawaaType.flowTitle.weight),
          textAlign: dir.textAlign,
          writingDirection: dir.writingDirection,
        }]}
      >
        {title}
      </Text>
      {end ? <View style={styles.slot}>{end}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', gap: sawaaSpacing.md, minHeight: 44 },
  slot: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', alignSelf: 'auto' },
  title: {
    flex: 1,
    minWidth: 0,
    fontSize: sawaaType.flowTitle.fontSize,
    lineHeight: sawaaType.flowTitle.lineHeight,
  },
});
