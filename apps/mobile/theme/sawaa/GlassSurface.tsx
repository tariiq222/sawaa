import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, View, PressableProps, StyleProp, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { LinearGradient } from 'expo-linear-gradient';
import { useReducedTransparency, useIncreasedContrast, useReduceMotion } from '../../hooks/useA11y';
import { useTheme } from '../useTheme';
import {
  sawaaBlur, getSawaaColors, getSawaaRoles, sawaaRadius,
  getGlassRecipe, getGlassShadowStyle, type GlassRecipeName,
} from './tokens';
import { useBlurTarget } from './BlurTargetContext';

type SurfaceVariant = 'base' | 'strong' | 'soft' | 'dark';
export type GlassSurfaceVariant = SurfaceVariant | 'regular' | 'clear';

export type GlassSurfaceProps = Omit<PressableProps, 'style' | 'children' | 'onPress'> & {
  variant?: GlassSurfaceVariant;
  /** Opt a control rail or floating panel into native glass where supported. */
  material?: 'surface' | 'glass';
  /** Let the floating tab lens lift over the edge while keeping the material clipped. */
  allowOverflow?: boolean;
  tint?: string;
  radius?: number;
  padding?: number | ViewStyle['padding'];
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  interactive?: boolean;
  pressed?: boolean;
  onPress?: PressableProps['onPress'];
  /**
   * Named glass material (see glassRecipes.ts). Defines color and contrast on the fallback path.
   */
  recipe?: GlassRecipeName;
  /**
   * Use backdrop blur for floating surfaces when system glass is unavailable.
   */
  live?: boolean;
};

/** These recipes sit on dark material, so their blur uses the dark tint. */
const DARK_BLUR_RECIPES: readonly GlassRecipeName[] = ['onFeature', 'photoChip'];

function toSurfaceVariant(variant: GlassSurfaceVariant): SurfaceVariant {
  if (variant === 'regular') return 'base';
  if (variant === 'clear') return 'soft';
  return variant;
}

/**
 * Shared Sawaa surface, using the original GlassSurface treatment: native
 * Liquid Glass on supported iOS, otherwise a translucent fill and diagonal
 * highlight. The legacy Glass entry point delegates here too.
 */
export function GlassSurface({
  variant = 'base',
  material = 'surface',
  allowOverflow = false,
  tint,
  radius = sawaaRadius.xl,
  padding,
  style,
  children,
  interactive = false,
  onPress,
  onPressIn,
  onPressOut,
  onLongPress,
  delayLongPress,
  disabled,
  pressed: pressedOverride,
  recipe,
  live = false,
  ...viewProps
}: GlassSurfaceProps) {
  const surfaceVariant = toSurfaceVariant(variant);
  const isDark = surfaceVariant === 'dark';
  const reduceTransparency = useReducedTransparency();
  const increasedContrast = useIncreasedContrast();
  const reduceMotion = useReduceMotion();
  const { theme, scheme } = useTheme();
  const blurTarget = useBlurTarget();
  const glassScheme = isDark || scheme === 'dark' ? 'dark' : 'light';
  const colors = getSawaaColors(glassScheme);
  const fillMap = {
    base: colors.glass.bg,
    strong: colors.glass.bgStrong,
    soft: colors.glass.bgSoft,
    dark: colors.glass.darkBg,
  };
  const borderMap = {
    base: colors.glass.border,
    strong: colors.glass.border,
    soft: colors.glass.borderSoft,
    dark: colors.glass.darkBorder,
  };
  const opaqueSurface = isDark
    ? colors.glass.opaqueDarkBg
    : theme?.colors?.surface ?? colors.glass.opaqueBg;
  const fallbackFill = fillMap[surfaceVariant];
  const solidFill = surfaceVariant === 'soft'
    ? getSawaaRoles(glassScheme).surfaceLow
    : surfaceVariant === 'strong'
      ? getSawaaRoles(glassScheme).surface
      : getSawaaRoles(glassScheme).surface;
  const useGlass = material === 'glass' && !reduceTransparency;
  const usePressable = Boolean(interactive || onPress || onPressIn || onPressOut || onLongPress);
  // A single material per surface. Reading cards and photo captions stay quiet.
  const glassControl = recipe === 'frost' || recipe === 'tinted' || recipe === 'onFeature';
  const wantsNative = recipe
    ? material === 'glass' || (glassControl && (live || usePressable))
    : useGlass;
  const nativeGlass =
    Platform.OS === 'ios' &&
    wantsNative && !reduceTransparency && !increasedContrast && recipe !== 'disabled' &&
    isGlassEffectAPIAvailable() &&
    isLiquidGlassAvailable();
  const [pressedInternal, setPressedInternal] = useState(false);
  const pressed = pressedOverride ?? pressedInternal;
  const flat = StyleSheet.flatten(style) ?? {};
  const pressTransform: ViewStyle | undefined = usePressable && pressed && !reduceMotion && !nativeGlass
    ? { transform: [{ scale: 0.96 }] }
    : undefined;
  const wrapperTransition = Platform.OS === 'web' && usePressable && !reduceMotion
    ? { transition: 'transform 220ms cubic-bezier(0.2,0.9,0.25,1)', cursor: 'pointer' } as ViewStyle
    : null;
  const handlePressIn: NonNullable<GlassSurfaceProps['onPressIn']> = (event) => {
    setPressedInternal(true);
    onPressIn?.(event);
  };
  const handlePressOut: NonNullable<GlassSurfaceProps['onPressOut']> = (event) => {
    setPressedInternal(false);
    onPressOut?.(event);
  };

  if (recipe) {
    const def = getGlassRecipe(recipe, glassScheme);
    const androidBlur = Platform.OS === 'android' && Number(Platform.Version) >= 31 && blurTarget != null;
    const canBlur = live && !reduceTransparency && def.blur > 0 && (Platform.OS !== 'android' || androidBlur);
    // Live but unable to blur (old Android, no target): a denser tint stands in.
    const tintFill = reduceTransparency ? def.opaque
      : live && !canBlur && def.blur > 0 ? def.raisedFill
      : def.fill;
    const borderColor = increasedContrast ? def.foreground
      : reduceTransparency ? def.opaqueBorder : def.border;
    const borderWidth = increasedContrast ? 2 : borderColor ? 1 : 0;
    const shadow = !nativeGlass && Platform.OS === 'ios' && def.shadow ? getGlassShadowStyle(def.shadow, glassScheme) : null;
    const recipeStyle = [
      { borderRadius: radius, position: 'relative' } as ViewStyle,
      style,
      shadow,
      pressTransform,
      wrapperTransition,
    ];
    const recipeBody = (
      <>
        {nativeGlass ? (
          <GlassView
            style={[StyleSheet.absoluteFillObject, { borderRadius: radius }]}
            glassEffectStyle={variant === 'clear' ? 'clear' : 'regular'}
            colorScheme={recipe === 'onFeature' ? 'dark' : glassScheme}
            tintColor={tint ?? (recipe === 'tinted' ? def.opaque : undefined)}
            isInteractive={usePressable && !disabled && !reduceMotion}
            accessible={false}
          />
        ) : (
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, {
              borderRadius: radius, overflow: 'hidden', borderWidth, borderColor: borderColor ?? 'transparent',
            }]}
          >
            {canBlur ? (
              <BlurView
                intensity={def.blur}
                tint={DARK_BLUR_RECIPES.includes(recipe) ? 'dark' : glassScheme}
                blurMethod={Platform.OS === 'android' ? 'dimezisBlurViewSdk31Plus' : undefined}
                blurTarget={Platform.OS === 'android' ? blurTarget ?? undefined : undefined}
                style={StyleSheet.absoluteFill}
              />
            ) : null}
            <View style={[StyleSheet.absoluteFill, { backgroundColor: tintFill }]} />
            {tint && !reduceTransparency ? (
              <View style={[StyleSheet.absoluteFill, { backgroundColor: tint }]} />
            ) : null}
            {def.highlight && !reduceTransparency ? (
              <View
                style={{
                  position: 'absolute', top: 0, height: 1, left: radius / 2, right: radius / 2,
                  backgroundColor: def.highlight,
                }}
              />
            ) : null}
          </View>
        )}
        <View style={[
          { position: 'relative', zIndex: 1, flexGrow: 1, flexShrink: 1, borderRadius: radius, overflow: allowOverflow ? 'visible' : 'hidden' },
          flat.gap != null && { gap: flat.gap },
          flat.flexDirection != null && { flexDirection: flat.flexDirection },
          flat.alignItems != null && { alignItems: flat.alignItems },
          flat.justifyContent != null && { justifyContent: flat.justifyContent },
          padding !== undefined && { padding },
        ]}>{children}</View>
      </>
    );
    return usePressable ? (
      <Pressable
        {...viewProps}
        disabled={disabled}
        onPress={onPress}
        onLongPress={onLongPress}
        delayLongPress={delayLongPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        accessibilityRole={viewProps.accessibilityRole ?? 'button'}
        style={recipeStyle}
      >
        {recipeBody}
      </Pressable>
    ) : <View {...viewProps} style={recipeStyle}>{recipeBody}</View>;
  }

  const containerStyle: ViewStyle = {
    borderRadius: radius,
    position: 'relative',
    borderWidth: increasedContrast ? 2 : StyleSheet.hairlineWidth,
    borderColor: increasedContrast
      ? isDark ? colors.glass.opaqueDarkBorder : theme?.colors?.textPrimary ?? colors.ink[900]
      : useGlass ? borderMap[surfaceVariant] : getSawaaRoles(glassScheme).surfaceHigh,
    overflow: 'hidden',
    backgroundColor: reduceTransparency ? opaqueSurface
      : useGlass ? (Platform.OS === 'android' ? fallbackFill : 'transparent') : solidFill,
  };
  const wrapperStyle = [
    containerStyle,
    style,
    reduceTransparency ? { backgroundColor: opaqueSurface }
      : !useGlass ? { backgroundColor: solidFill } : null,
    pressTransform,
    wrapperTransition,
  ];
  const body = (
    <>
      {nativeGlass ? (
        <GlassView
          style={[StyleSheet.absoluteFillObject, { borderRadius: radius }]}
          glassEffectStyle={surfaceVariant === 'soft' ? 'clear' : 'regular'}
          colorScheme={glassScheme}
          tintColor={tint ?? (isDark ? colors.glass.darkBg : undefined)}
          isInteractive={usePressable && !disabled && !reduceMotion}
        />
      ) : useGlass ? (
        <>
          {Platform.OS === 'ios' ? (
            <BlurView
              intensity={sawaaBlur[surfaceVariant]}
              tint={glassScheme}
              style={StyleSheet.absoluteFill}
            />
          ) : null}
          <View
            style={[StyleSheet.absoluteFill, { backgroundColor: fallbackFill }]}
            pointerEvents="none"
          />
          <LinearGradient
            colors={getSawaaRoles(glassScheme).highlight}
            locations={[0, 0.22, 0.55, 1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
          {tint ? (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: tint }]} pointerEvents="none" />
          ) : null}
        </>
      ) : null}
      <View style={[
        { position: 'relative', zIndex: 1 },
        flat.gap != null && { gap: flat.gap },
        flat.flexDirection != null && { flexDirection: flat.flexDirection },
        flat.alignItems != null && { alignItems: flat.alignItems },
        flat.justifyContent != null && { justifyContent: flat.justifyContent },
        padding !== undefined && { padding },
      ]}>{children}</View>
    </>
  );
  if (usePressable) {
    return (
      <Pressable
        {...viewProps}
        disabled={disabled}
        onPress={onPress}
        onLongPress={onLongPress}
        delayLongPress={delayLongPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        accessibilityRole={viewProps.accessibilityRole ?? 'button'}
        style={wrapperStyle}
      >
        {body}
      </Pressable>
    );
  }
  return <View {...viewProps} style={wrapperStyle}>{body}</View>;
}
