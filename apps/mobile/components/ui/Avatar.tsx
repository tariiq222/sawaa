import React from 'react';
import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { View, Text, Image } from 'react-native';
import { getSawaaRoles, withAlpha } from '@/theme/sawaa/tokens';
import { useTheme } from '@/theme/useTheme';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';

interface AvatarProps {
  size?: number;
  name: string;
  imageUrl?: string | null;
  color?: string;
}

export function Avatar({
  size = 48,
  name,
  imageUrl,
  color: colorOverride,
}: AvatarProps) {
  const { locale } = useDir();
  const colors = useSawaaColors();
  const { scheme } = useTheme();
  const roles = getSawaaRoles(scheme);
  const color = colorOverride ?? roles.selection.fill;
  if (imageUrl) {
    return (
      <Image
        source={{ uri: imageUrl }}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.glass.opaqueBg,
        }}
      />
    );
  }

  const initials = name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: withAlpha(colorOverride ?? roles.action.fill, colorOverride ? 0.094 : 0.3),
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        style={{
          color,
          fontSize: size * 0.35,
          letterSpacing: 0,
          fontFamily: getFontName(locale, '700'),
        }}
      >
        {initials}
      </Text>
    </View>
  );
}
