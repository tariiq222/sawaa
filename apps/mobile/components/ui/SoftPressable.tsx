import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { useReduceMotion } from '@/hooks/useA11y';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Animate only the pressed item, never the glass or the surrounding layout. */
export function SoftPressable({ style, ...props }: Omit<PressableProps, 'style' | 'onPressIn' | 'onPressOut'> & {
  style?: StyleProp<ViewStyle>;
}) {
  const reduced = useReduceMotion();
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (reduced) scale.setValue(1);
    return () => scale.stopAnimation();
  }, [reduced, scale]);

  const animate = (pressed: boolean) => {
    if (reduced || props.disabled) return;
    Animated.timing(scale, {
      toValue: pressed ? 0.965 : 1,
      duration: pressed ? 85 : 160,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
      isInteraction: false,
    }).start();
  };
  return <AnimatedPressable {...props} onPressIn={() => animate(true)} onPressOut={() => animate(false)}
    style={[style, !reduced && { transform: [{ scale }] }]} />;
}
