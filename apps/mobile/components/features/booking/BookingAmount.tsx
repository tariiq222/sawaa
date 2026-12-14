import React from 'react';
import { Image, Text, useWindowDimensions, type StyleProp, type TextStyle } from 'react-native';
import { useDir } from '@/hooks/useDir';
import { formatCurrencyAmount } from '@/lib/currency-display';
import { formatHalalas } from '@/lib/money';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';

interface Props {
  amount: number;
  currency?: string;
  style?: StyleProp<TextStyle>;
  size: number;
}

/** Use the bundled mark even when the system font predates it. VoiceOver reads the currency name. */
export function BookingAmount({ amount, currency, style, size }: Props) {
  const { isRTL } = useDir();
  const { fontScale } = useWindowDimensions();
  const color = useSawaaColors().teal[700];
  const label = formatCurrencyAmount(amount, currency, isRTL);
  const height = fontScale * size;
  if (currency && currency !== 'SAR') return <Text style={[style, { color }]}>{label}</Text>;
  return (
    <Text accessibilityLabel={label} style={[style, { color }]}>
      {formatHalalas(amount, { locale: isRTL ? 'ar-SA' : 'en-US' })}{' '}
      <Image source={require('@/assets/sawa/riyal.png')} testID="riyal-mark" accessible={false}
        resizeMode="contain" style={{ height, width: height * 0.895, tintColor: color }} />
    </Text>
  );
}
