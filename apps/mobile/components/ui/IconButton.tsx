import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useDir } from '@/hooks/useDir';
import { GlassSurface } from '@/theme/sawaa/GlassSurface';
import { getGlassRecipe, getSawaaRoles } from '@/theme/sawaa/tokens';
import { useTheme } from '@/theme/useTheme';

const SIZE = 44;
const BADGE = 10;

export interface IconButtonProps {
  /** Icon node, or a function that receives the recipe's foreground color. */
  icon: React.ReactNode | ((color: string) => React.ReactNode);
  onPress?: () => void;
  accessibilityLabel: string;
  /** Real backdrop blur; only for buttons that content scrolls beneath. */
  live?: boolean;
  /** Small dot on the logical end corner, e.g. unread notifications. */
  badge?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Round 44pt frost-glass icon button. */
export function IconButton({
  icon, onPress, accessibilityLabel, live = false, badge = false, disabled, style, testID,
}: IconButtonProps) {
  const dir = useDir();
  const { scheme } = useTheme();
  const color = getGlassRecipe('frost', scheme).foreground;
  return (
    <GlassSurface
      recipe="frost"
      live={live}
      radius={SIZE / 2}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: Boolean(disabled) }}
      testID={testID}
      style={[styles.button, style]}
    >
      {typeof icon === 'function' ? icon(color) : icon}
      {badge ? (
        <View testID="icon-button-badge" pointerEvents="none" style={[styles.badgeLayer, { flexDirection: dir.row }]}>
          <View style={[styles.badge, { backgroundColor: getSawaaRoles(scheme).danger.fill }]} />
        </View>
      ) : null}
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  button: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  badgeLayer: { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end', alignItems: 'flex-start', padding: 10 },
  badge: { width: BADGE, height: BADGE, borderRadius: BADGE / 2 },
});
