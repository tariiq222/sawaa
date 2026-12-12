import React, { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, type AccessibilityState, StyleSheet, Text, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';
import { GlassSurface } from '@/theme/sawaa/GlassSurface';
import { getGlassRecipe, getSawaaColors, getSawaaRoles, sawaaRadius, sawaaSpacing, sawaaType, withAlpha } from '@/theme/sawaa/tokens';

export interface AppButtonProps {
  label: React.ReactNode;
  onPress?: () => void | Promise<void>;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'soft';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  accessibilityLabel?: string;
  /** Merged with the disabled/busy state the button already reports. */
  accessibilityState?: AccessibilityState;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  labelStyle?: StyleProp<TextStyle>;
  textStyle?: StyleProp<TextStyle>;
  fontFamily?: string;
  minHeight?: number;
  height?: number;
  tone?: 'brand' | 'neutral';
}

/**
 * Shared action renderer with the latest synchronous and asynchronous press lock.
 * Primary is static `tinted` glass with the recipe's contrasting label; secondary, ghost
 * and soft are text-style; danger stays a solid fill.
 */
export function AppButton({ label, onPress, variant = 'primary', size = 'md', disabled, loading,
  icon, accessibilityLabel, accessibilityState, testID, style, labelStyle, textStyle, fontFamily, minHeight, height,
  tone = 'brand' }: AppButtonProps) {
  const { scheme } = useTheme();
  const dir = useDir();
  const roles = getSawaaRoles(scheme);
  const palette = getSawaaColors(scheme);
  const pending = useRef(false);
  const [running, setRunning] = useState(false);
  const busy = Boolean(loading || running);
  const unavailable = Boolean(disabled || !onPress);
  const inactive = unavailable || busy;
  const recipe = unavailable ? 'disabled' : 'tinted';
  const foreground = variant === 'primary' ? getGlassRecipe(recipe, scheme).foreground
    : variant === 'danger' ? roles.danger.foreground
      : tone === 'neutral' ? palette.ink[900] : palette.teal[scheme === 'light' ? 900 : 700];
  const handlePress = () => {
    if (inactive || pending.current || !onPress) return;
    pending.current = true;
    try {
      const result = onPress();
      if (!result) {
        void Promise.resolve().then(() => { pending.current = false; });
        return;
      }
      setRunning(true);
      return result.finally(() => { pending.current = false; setRunning(false); });
    } catch (error) { pending.current = false; throw error; }
  };
  const content = <>
    {busy ? <ActivityIndicator color={foreground} size="small" /> : icon}
    <Text style={[styles.label, { color: foreground,
      fontFamily: fontFamily ?? getFontName(dir.locale, sawaaType.action.weight),
      writingDirection: dir.writingDirection }, labelStyle, textStyle]}>{label}</Text>
  </>;
  const minimum = Math.max(44, minHeight ?? height ?? { sm: 44, md: 56, lg: 64 }[size]);
  const contentStyle: ViewStyle = {
    minHeight: minimum,
    paddingVertical: size === 'sm' ? sawaaSpacing.sm : sawaaSpacing.md,
    paddingHorizontal: size === 'lg' ? sawaaSpacing['2xl'] : sawaaSpacing.lg,
    flexDirection: dir.row, alignItems: 'center', justifyContent: 'center', gap: sawaaSpacing.sm,
    borderRadius: sawaaRadius.pill, overflow: 'hidden',
  };
  const a11y = {
    accessibilityRole: 'button',
    accessibilityLabel: accessibilityLabel ?? (typeof label === 'string' ? label : undefined),
    accessibilityState: { ...accessibilityState, disabled: inactive, busy },
    testID,
  } as const;

  if (variant === 'primary') {
    return <GlassSurface recipe={recipe} radius={minimum / 2} onPress={handlePress} disabled={inactive}
      {...a11y} style={[styles.button, { minHeight: minimum },
        { flexDirection: dir.row, alignItems: 'center', justifyContent: 'center', gap: sawaaSpacing.sm,
          paddingVertical: contentStyle.paddingVertical, paddingHorizontal: contentStyle.paddingHorizontal },
        busy && !unavailable ? { opacity: 0.7 } : undefined, style]}>
      {content}
    </GlassSurface>;
  }
  return <Pressable disabled={inactive} onPress={handlePress} {...a11y}
    style={({ pressed }) => [styles.button, { minHeight: minimum }, contentStyle,
      variant === 'soft' ? { backgroundColor: withAlpha(palette.teal[600], 0.12) } : undefined,
      variant === 'danger' ? { backgroundColor: roles.danger.fill } : undefined,
      pressed && !inactive ? (variant === 'danger' ? { opacity: 0.85 } : { backgroundColor: roles.surfaceHigh }) : undefined,
      { opacity: inactive ? 0.55 : 1 }, style]}>
    {content}
  </Pressable>;
}
const styles = StyleSheet.create({
  button: { borderRadius: sawaaRadius.pill },
  label: { fontSize: sawaaType.action.fontSize, lineHeight: sawaaType.action.lineHeight,
    flexShrink: 1, minWidth: 0, textAlign: 'center' },
});
