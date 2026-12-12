import React from 'react';
import { Image, Keyboard, Platform, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Tabs } from 'expo-router';

import { AppleTabBar, hasAppleTabs } from './AppleTabBar';
import { GlassTabStrip, type GlassTab } from './GlassTabStrip';
import { GlassSurface } from '@/theme/sawaa/GlassSurface';
import { sawaaRadius } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';
import type { TabIconSource } from '@/theme/sawaa/tabIcons';
import { TAB_BAR_BOTTOM_MARGIN, TAB_BAR_HEIGHT, TAB_BAR_SIDE_MARGIN } from '@/theme/sawaa/useTabBarInset';

/** The props React Navigation hands to the `tabBar` render prop of expo-router's `Tabs`. */
export type FloatingTabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

const tabSymbols: Record<string, string> = {
  home: 'house', appointments: 'calendar', 'clinics-tab': 'cross.case', 'specialists-tab': 'person.2', 'packages-tab': 'ticket',
  today: 'sun.max', calendar: 'calendar', clients: 'person.2', profile: 'person.crop.circle',
};

const BAR_PADDING = 5;
const ICON_SIZE = 22;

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
 * Native iOS tab bar with a shared fallback for other platforms. It sits above the scenes
 * (absolutely positioned), so scrolled content passes beneath it; screens add
 * `useTabBarInset()` to their bottom padding.
 */
export function FloatingTabBar({ state, descriptors, navigation }: FloatingTabBarProps) {
  const insets = useSafeAreaInsets();
  const colors = useSawaaColors();
  const [keyboardVisible, setKeyboardVisible] = React.useState(
    () => Platform.OS === 'android' && Keyboard.isVisible(),
  );
  React.useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  if (keyboardVisible) return null;

  const items: (GlassTab & { symbol: string })[] = [];
  for (const route of state.routes) {
    const { options } = descriptors[route.key];
    if (isHiddenTab(options)) continue;
    items.push({
      key: route.key,
      symbol: tabSymbols[route.name] ?? 'circle',
      label: typeof options.tabBarLabel === 'string' ? options.tabBarLabel : options.title ?? route.name,
      accessibilityLabel: options.tabBarAccessibilityLabel,
      testID: options.tabBarButtonTestID,
      icon: (focused, color) => options.tabBarIcon?.({ focused, color, size: ICON_SIZE }),
      onPress: () => {
        const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
        if (event.defaultPrevented) return false;
        if (state.routes[state.index].key !== route.key) {
          navigation.navigate(route.name, route.params);
        }
      },
      onLongPress: () => navigation.emit({ type: 'tabLongPress', target: route.key }),
    });
  }

  if (hasAppleTabs) {
    return (
      <AppleTabBar testID="navigation-tabs" items={items} selected={state.routes[state.index]?.key}
        style={{ position: 'absolute', start: 0, end: 0, bottom: insets.bottom + TAB_BAR_BOTTOM_MARGIN }} />
    );
  }

  return (
    <GlassSurface
      recipe="frost"
      live
      tint={colors.glass.bgStrong}
      allowOverflow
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
      <GlassTabStrip items={items} selected={state.routes[state.index]?.key} />
    </GlassSurface>
  );
}
