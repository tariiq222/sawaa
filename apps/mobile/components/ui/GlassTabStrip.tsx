import React, { useLayoutEffect, useRef, useState } from 'react';
import {
  Animated, Pressable, StyleSheet, Text, View,
  type GestureResponderEvent, type LayoutRectangle, type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, LinearGradient as Gradient, Rect, Stop } from 'react-native-svg';

import { useDir } from '@/hooks/useDir';
import { useReduceMotion, useReducedTransparency, useIncreasedContrast } from '@/hooks/useA11y';
import { GlassSurface } from '@/theme/sawaa/GlassSurface';
import { useTabBarStyle } from '@/theme/sawaa/useTabBarStyle';
import { sawaaColors, sawaaRadius, sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';

export interface GlassTab {
  key: string;
  label: string;
  accessibilityLabel?: string;
  testID?: string;
  icon: (focused: boolean, color: string) => React.ReactNode;
  onPress: () => void;
  onLongPress?: () => void;
}

type Frame = LayoutRectangle;
type Touch = { x: number; y: number; key: string };
type Appearance = ReturnType<typeof useTabBarStyle>;
const spring = (value: Animated.Value, toValue: number) => Animated.spring(value, {
  toValue, stiffness: 410, damping: 32, mass: 0.8, useNativeDriver: true, isInteraction: false,
});

// A narrow highlight along the curved rim, clear across the label and icon.
function Refraction({ frame, radius }: { frame: Frame; radius: number }) {
  const id = React.useId().replace(/[^a-z0-9]/gi, '');
  const { width, height } = frame;
  if (width < 4 || height < 4) return null;
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      <Defs>
        <Gradient id={id} x1="0%" y1="0%" x2="75%" y2="100%">
          <Stop offset="0" stopColor={sawaaColors.accent.sky} stopOpacity={0.33} />
          <Stop offset="0.16" stopColor={sawaaColors.glass.opaqueDarkBorder} stopOpacity={0.08} />
          <Stop offset="0.82" stopColor={sawaaColors.glass.opaqueDarkBorder} stopOpacity={0} />
          <Stop offset="0.90" stopColor={sawaaColors.teal[300]} stopOpacity={0.4} />
          <Stop offset="0.94" stopColor={sawaaColors.accent.violet} stopOpacity={0.52} />
          <Stop offset="0.97" stopColor={sawaaColors.accent.rose} stopOpacity={0.36} />
          <Stop offset="1" stopColor={sawaaColors.accent.amber} stopOpacity={0.23} />
        </Gradient>
      </Defs>
      <Rect x={1.5} y={1.5} width={width - 3} height={height - 3} rx={radius - 1.5}
        fill="none" stroke={`url(#${id})`} strokeWidth={2} />
    </Svg>
  );
}

/** The native glass moves as one object. Its glow and rim never intercept touches. */
function Lens({ frame, raised, reduced, appearance, compact, x, tracking }: {
  x: Animated.Value; tracking: boolean;
  frame: Frame; raised: boolean; reduced: boolean; appearance: Appearance; compact: boolean;
}) {
  const opaque = useReducedTransparency();
  const contrast = useIncreasedContrast();
  const y = useRef(new Animated.Value(frame.y)).current;
  const lift = useRef(new Animated.Value(0)).current;
  const stretch = useRef(new Animated.Value(0)).current;
  const previous = useRef<Frame | null>(null);
  useLayoutEffect(() => {
    const first = !previous.current;
    const moved = previous.current?.x !== frame.x || previous.current?.y !== frame.y;
    previous.current = frame;
    if (tracking && !reduced) {
      spring(y, frame.y).start();
      stretch.setValue(0.4);
    } else if (first || reduced) {
      x.setValue(frame.x);
      y.setValue(frame.y);
      stretch.setValue(0);
    } else {
      spring(x, frame.x).start();
      spring(y, frame.y).start();
      if (!moved) spring(stretch, 0).start();
      else Animated.sequence([Animated.timing(stretch, {
        toValue: 1, duration: 95, useNativeDriver: true, isInteraction: false,
      }), spring(stretch, 0)]).start();
    }
  }, [frame, reduced, stretch, tracking, x, y]);
  useLayoutEffect(() => {
    if (reduced) lift.setValue(0);
    else spring(lift, raised ? 1 : 0).start();
  }, [lift, raised, reduced]);

  const radius = Math.min(frame.width / 2, frame.height / 2, compact ? sawaaRadius.tile : sawaaRadius.bar);
  const solid = opaque || contrast;
  return (
    <Animated.View pointerEvents="none" accessible={false} accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants" testID="tab-lens"
      style={[styles.lens, {
        width: frame.width, height: frame.height, borderRadius: radius,
        shadowColor: appearance.shadow, shadowOpacity: solid ? 0 : 0.14,
        transform: [
          { translateX: x }, { translateY: y },
          { scaleX: Animated.add(1, Animated.add(Animated.multiply(lift, 0.095), Animated.multiply(stretch, 0.09))) },
          { scaleY: Animated.add(1, Animated.add(Animated.multiply(lift, 0.17), Animated.multiply(stretch, -0.035))) },
        ],
      }]}>
      {solid ? (
        <View style={[StyleSheet.absoluteFill, { borderRadius: radius, backgroundColor: appearance.opaque,
          borderWidth: contrast ? 2 : 1, borderColor: appearance.activeForeground }]} />
      ) : (
        <>
          <GlassSurface material="glass" variant="clear" recipe="frost" tint={appearance.tint} radius={radius}
            style={StyleSheet.absoluteFill} />
          <LinearGradient colors={appearance.sheen} locations={[0, 0.32, 0.75, 1]}
            start={{ x: 0.25, y: 0 }} end={{ x: 0.74, y: 1 }}
            style={[StyleSheet.absoluteFill, { borderRadius: radius, borderColor: appearance.rim,
              borderTopColor: appearance.light, borderWidth: 1 }]} />
          <Refraction frame={frame} radius={radius} />
        </>
      )}
    </Animated.View>
  );
}

function TabContent({ item, focused, raised, compact, appearance, reduced }: {
  item: GlassTab; focused: boolean; raised: boolean; compact: boolean; appearance: Appearance; reduced: boolean;
}) {
  const size = focused ? (raised ? 1.13 : 1.06) : 1;
  const scale = useRef(new Animated.Value(reduced ? 1 : size)).current;
  useLayoutEffect(() => {
    if (reduced) scale.setValue(1);
    else spring(scale, size).start();
  }, [scale, size, reduced]);
  const color = focused ? appearance.activeForeground : appearance.idleForeground;
  return (
    <Animated.View pointerEvents="none" style={[styles.content, { transform: [{ scale }] }]}>
      {item.icon(focused, color)}
      <Text numberOfLines={compact ? 2 : 1} adjustsFontSizeToFit minimumFontScale={0.75}
        style={[compact ? styles.caption : styles.label, {
          color, fontFamily: focused ? appearance.activeFontFamily : appearance.idleFontFamily,
        }]}>{item.label}</Text>
    </Animated.View>
  );
}

/** Measured coordinates follow RTL, hidden routes and wrapped categories without index math. */
export function GlassTabStrip({ items, selected, columns }: {
  items: GlassTab[]; selected?: string; columns?: number;
}) {
  const appearance = useTabBarStyle();
  const reduced = useReduceMotion();
  const dir = useDir();
  const [frames, setFrames] = useState<Record<string, Frame>>({});
  const [preview, setPreview] = useState<string>();
  const touch = useRef<Touch | null>(null);
  const dragging = useRef(false);
  const xPosition = useRef(new Animated.Value(0)).current;
  const [tracking, setTracking] = useState(false);
  const active = items.some(item => item.key === preview) ? preview : selected;
  const compact = columns !== undefined;
  const target = active ? frames[active] : undefined;
  const clear = () => {
    touch.current = null;
    dragging.current = false;
    setTracking(false);
    setPreview(undefined);
  };
  // Capture only a deliberate horizontal drag. Vertical movement stays with the Home scroll view.
  const capture = ({ nativeEvent: event }: GestureResponderEvent) => {
    const start = touch.current;
    if (!start || !frames[start.key]) return false;
    const dx = Math.abs(event.pageX - start.x);
    const horizontal = dx > 7 && dx > 1.4 * Math.abs(event.pageY - start.y);
    if (horizontal) dragging.current = true;
    return horizontal;
  };
  const hit = ({ nativeEvent: event }: GestureResponderEvent, follow = false) => {
    const start = touch.current;
    if (!start) return;
    const from = frames[start.key];
    if (!from) return;
    const x = from.x + from.width / 2 + event.pageX - start.x;
    const y = from.y + from.height / 2 + event.pageY - start.y;
    const found = items.find(item => {
      const rect = frames[item.key];
      return rect && x >= rect.x - 2 && x <= rect.x + rect.width + 2 &&
        y >= rect.y && y <= rect.y + rect.height;
    });
    if (follow && found && !reduced) {
      const width = frames[found.key].width;
      const end = Math.max(...items.map(item => {
        const rect = frames[item.key];
        return rect ? rect.x + rect.width : 0;
      }));
      xPosition.setValue(Math.max(0, Math.min(x - width / 2, end - width)));
    }
    return found;
  };

  return (
    <View testID="tab-track" style={[compact ? styles.grid : styles.row, { flexDirection: dir.row }]}
      onMoveShouldSetResponderCapture={capture}
      onResponderGrant={event => { setTracking(true); setPreview(hit(event, true)?.key); }}
      onResponderMove={event => setPreview(hit(event, true)?.key)}
      onResponderRelease={event => {
        const next = hit(event);
        clear();
        if (next && next.key !== selected) next.onPress();
      }}
      onResponderTerminate={clear}>
      {target ? <Lens x={xPosition} tracking={tracking} frame={target} raised={!!preview} reduced={reduced} appearance={appearance} compact={compact} /> : null}
      {items.map((item, index) => {
        const count = columns ? Math.min(columns, items.length - Math.floor(index / columns) * columns) : items.length;
        const cell: ViewStyle = compact ? { width: `${100 / count}%` } : { flex: 1 };
        return (
          <Pressable key={item.key} accessibilityRole="tab" accessibilityState={{ selected: item.key === selected }}
            testID={item.testID} accessibilityLabel={item.accessibilityLabel ?? item.label}
            style={[styles.tab, compact && styles.shortcut, cell]}
            onLayout={({ nativeEvent: { layout } }) => {
              const { x, y, width, height } = layout;
              setFrames(old => ({ ...old, [item.key]: { x, y, width, height } }));
            }}
            onPressIn={event => {
              if (event?.nativeEvent) touch.current = { key: item.key, x: event.nativeEvent.pageX, y: event.nativeEvent.pageY };
              setPreview(item.key);
            }}
            onPressOut={() => { if (!dragging.current) clear(); }}
            onLongPress={item.onLongPress} onPress={item.onPress}>
            <TabContent item={item} compact={compact} focused={active === item.key}
              raised={preview === item.key} appearance={appearance} reduced={reduced} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  lens: { position: 'absolute', left: 0, top: 0, shadowRadius: 7, shadowOffset: { width: 0, height: 4 } },
  row: { flex: 1, gap: sawaaSpacing.xs },
  grid: { flexWrap: 'wrap', rowGap: sawaaSpacing.xs },
  tab: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  shortcut: { minHeight: 62, paddingVertical: sawaaSpacing.sm },
  content: { alignItems: 'center', justifyContent: 'center', maxWidth: '92%', gap: 3 },
  label: { fontSize: sawaaType.micro.fontSize, lineHeight: sawaaType.micro.lineHeight, textAlign: 'center' },
  caption: { fontSize: sawaaType.caption.fontSize, lineHeight: sawaaType.caption.lineHeight, textAlign: 'center' },
});
