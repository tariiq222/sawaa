import { StyleSheet } from 'react-native';
import { sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import type { useSawaaColors } from '@/theme/sawaa/useSawaaColors';

export const createPaymentStyles = (colors: ReturnType<typeof useSawaaColors>) => StyleSheet.create({
  scroll: { paddingHorizontal: sawaaSpacing.lg, gap: sawaaSpacing.flow },
  amount: {
    fontSize: sawaaType.body.fontSize,
    lineHeight: sawaaType.body.lineHeight,
    color: colors.ink[900],
  },
  methodsTile: { gap: sawaaSpacing.flow },
});
