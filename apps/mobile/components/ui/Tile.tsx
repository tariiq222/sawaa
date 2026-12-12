import React from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { useReduceMotion } from '@/hooks/useA11y';
import { GlassSurface } from '@/theme/sawaa/GlassSurface';
import { getSawaaRoles, sawaaRadius, sawaaSpacing } from '@/theme/sawaa/tokens';
import { useTheme } from '@/theme/useTheme';

export type TileVariant = 'solid' | 'feature' | 'glass';

export interface TileProps {
  /** `solid` = surface, `feature` = deep teal (white text), `glass` = static frost. */
  variant?: TileVariant;
  padding?: number;
  onPress?: () => void;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
  disabled?: boolean;
}

/** Bento tile: 28pt radius, optional press target with press feedback. */
export function Tile({
  variant = 'solid', padding = sawaaSpacing.lg, onPress, children, style,
  accessibilityLabel, accessibilityHint, testID, disabled,
}: TileProps) {
  const { scheme } = useTheme();
  const reduceMotion = useReduceMotion();
  const roles = getSawaaRoles(scheme);

  if (variant === 'glass') {
    return (
      <GlassSurface
        recipe="frost"
        radius={sawaaRadius.tile}
        padding={padding}
        style={style}
        onPress={onPress}
        disabled={disabled}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        testID={testID}
      >
        {children}
      </GlassSurface>
    );
  }

  const base: ViewStyle = {
    borderRadius: sawaaRadius.tile,
    padding,
    overflow: 'hidden',
    backgroundColor: variant === 'feature' ? roles.feature.fill : roles.surface,
  };

  if (!onPress) {
    return (
      <View
        style={[base, style]}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        testID={testID}
      >
        {children}
      </View>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: Boolean(disabled) }}
      testID={testID}
      style={({ pressed }) => [
        base,
        style,
        pressed && !disabled ? (reduceMotion ? { opacity: 0.85 } : { transform: [{ scale: 0.98 }] }) : null,
        disabled ? { opacity: 0.55 } : null,
      ]}
    >
      {children}
    </Pressable>
  );
}
