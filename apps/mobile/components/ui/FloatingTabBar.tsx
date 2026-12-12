import React from 'react';
import { Image, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Tabs } from 'expo-router';

import { useDir } from '@/hooks/useDir';
import { useReduceMotion } from '@/hooks/useA11y';
import { GlassSurface } from '@/theme/sawaa/GlassSurface';
import { sawaaRadius, sawaaType } from '@/theme/sawaa/tokens';
import type { TabIconSource } from '@/theme/sawaa/tabIcons';
import { TAB_BAR_BOTTOM_MARGIN, TAB_BAR_HEIGHT, TAB_BAR_SIDE_MARGIN } from '@/theme/sawaa/useTabBarInset';
import { useTabBarStyle } from '@/theme/sawaa/useTabBarStyle';

/** The props React Navigation hands to the `tabBar` render prop of expo-router's `Tabs`. */
export type FloatingTabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

const BAR_PADDING = 5;
const TAB_GAP = 4;
const ICON_SIZE = 22;
const PILL_RADIUS = sawaaRadius.bar - 6;

/**
 * A route is hidden when its options say `href: null`, or, after expo-router's Tabs
 * processor (which strips `href`), `tabBarItemStyle: { display: 'none' }`.
 */
function isHiddenTab(options: object): boolean {
  if ((options as { href?: unknown }).href === null) return true;
  const itemStyle = StyleSheet.flatten((options as { tabBarItemStyle?: StyleProp<ViewStyle> }).tabBarItemStyle);
  return itemStyle?.display === 'none';
}

/** `tabBarIcon` renderer for a template PNG from `tabIcons`, tinted with the tab colour. */
export function tabBarIconFor(icon: TabIconSource) {
  return function TabBarIcon({ focused, color }: { focused: boolean; color: string }) {
    return (
      <Image
        source={focused ? icon.selected : icon.default}
        style={{ width: ICON_SIZE, height: ICON_SIZE, tintColor: color }}
        accessibilityElementsHidden
        importantForAccessibility="no"
      />
    );
  };
}

/**
 * Floating glass tab bar, the same on iOS and Android. It sits above the scenes
 * (absolutely positioned), so scrolled content passes beneath it; screens add
 * `useTabBarInset()` to their bottom padding. The selected tab is a solid dark
 * pill; the row mirrors for Arabic through `useDir().row`.
 */
export function FloatingTabBar({ state, descriptors, navigation }: FloatingTabBarProps) {
  const dir = useDir();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const style = useTabBarStyle();

  return (
    <GlassSurface
      recipe="frost"
      live
      radius={sawaaRadius.bar}
      padding={BAR_PADDING}
      accessibilityRole="tablist"
      style={{
        position: 'absolute',
        start: TAB_BAR_SIDE_MARGIN,
        end: TAB_BAR_SIDE_MARGIN,
        bottom: insets.bottom + TAB_BAR_BOTTOM_MARGIN,
        height: TAB_BAR_HEIGHT,
      }}
    >
      <View style={{ flex: 1, flexDirection: dir.row, gap: TAB_GAP }}>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          if (isHiddenTab(options)) return null;
          const focused = state.index === index;
          const color = focused ? style.activeForeground : style.idleForeground;
          const label = typeof options.tabBarLabel === 'string'
            ? options.tabBarLabel
            : options.title ?? route.name;

          const onPress = () => {
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
          };
          const onLongPress = () => navigation.emit({ type: 'tabLongPress', target: route.key });

          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
              testID={options.tabBarButtonTestID}
              onPress={onPress}
              onLongPress={onLongPress}
              style={({ pressed }) => [
                styles.tab,
                focused && { backgroundColor: style.activeFill },
                pressed && !reduceMotion && { transform: [{ scale: 0.96 }] },
              ]}
            >
              {options.tabBarIcon?.({ focused, color, size: ICON_SIZE })}
              <Text
                numberOfLines={1}
                style={[styles.label, {
                  color,
                  fontFamily: focused ? style.activeFontFamily : style.idleFontFamily,
                }]}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  tab: {
    flex: 1,
    minHeight: 44,
    borderRadius: PILL_RADIUS,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  label: {
    fontSize: sawaaType.micro.fontSize,
    lineHeight: sawaaType.micro.lineHeight,
  },
});
