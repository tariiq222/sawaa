import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

let mockScheme = 'light';
const mockGlass = jest.fn();

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 20, left: 0, right: 0 }),
}));
jest.mock('@/theme/useTheme', () => ({ useTheme: () => ({ scheme: mockScheme, theme: { colors: {} } }) }));
jest.mock('@/hooks/useA11y', () => ({ useReduceMotion: () => false }));
jest.mock('@/hooks/useDir', () => ({ useDir: () => ({ locale: 'ar', isRTL: true, row: 'row-reverse' }) }));
jest.mock('@/theme/sawaa/GlassSurface', () => {
  const { View } = require('react-native');
  return {
    GlassSurface: (props: { children: React.ReactNode; style?: object }) => {
      mockGlass(props);
      return <View testID="glass" style={props.style}>{props.children}</View>;
    },
  };
});

import { getFontName } from '@/theme/fonts';
import { getSawaaColors, getSawaaRoles } from '@/theme/sawaa/tokens';
import { FloatingTabBar, tabBarIconFor } from '../FloatingTabBar';

const navigation = { emit: jest.fn(), navigate: jest.fn() };

type HiddenShape = 'href' | 'processed';

function buildProps(index = 0, hidden?: string, shape: HiddenShape = 'href') {
  const routes = [
    { key: 'a-key', name: 'a', params: { x: 1 } },
    { key: 'b-key', name: 'b' },
    { key: 'c-key', name: 'c' },
  ];
  const descriptors = Object.fromEntries(routes.map((route) => [route.key, {
    options: {
      title: `title-${route.name}`,
      tabBarIcon: () => <Text>{`icon-${route.name}`}</Text>,
      ...(route.name === hidden ? (shape === 'href' ? { href: null } : { tabBarItemStyle: [{ display: 'none' }] }) : null),
    },
  }]));
  return { state: { index, routes }, descriptors, navigation, insets: { top: 0, bottom: 0, left: 0, right: 0 } };
}
const renderBar = (index = 0, hidden?: string, shape: HiddenShape = 'href') =>
  render(<FloatingTabBar {...(buildProps(index, hidden, shape) as unknown as React.ComponentProps<typeof FloatingTabBar>)} />);

beforeEach(() => {
  mockScheme = 'light';
  mockGlass.mockClear();
  navigation.emit.mockReset().mockReturnValue({ defaultPrevented: false });
  navigation.navigate.mockReset();
});

describe('FloatingTabBar', () => {
  it('floats a live frost pill 64pt tall above the safe-area inset', () => {
    renderBar();
    const props = mockGlass.mock.calls[0][0];
    expect(props.recipe).toBe('frost');
    expect(props.live).toBe(true);
    expect(props.radius).toBe(32);
    expect(props.accessibilityRole).toBe('tablist');
    expect(StyleSheet.flatten(props.style)).toMatchObject({
      position: 'absolute', start: 16, end: 16, bottom: 30, height: 64,
    });
  });

  it('renders each route as a tab button with label, icon and selected state', () => {
    const screen = renderBar(1);
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((tab) => tab.props.accessibilityLabel)).toEqual(['title-a', 'title-b', 'title-c']);
    expect(tabs.map((tab) => tab.props.accessibilityState)).toEqual([
      { selected: false }, { selected: true }, { selected: false },
    ]);
    expect(screen.getByText('icon-b')).toBeTruthy();
  });

  it('paints the selected tab with the ink pill and idle tabs with secondary text', () => {
    const screen = renderBar(0);
    const colors = getSawaaColors('light');
    const [selected, idle] = screen.getAllByRole('tab');
    expect(StyleSheet.flatten(selected.props.style).backgroundColor).toBe(colors.ink[900]);
    expect(StyleSheet.flatten(idle.props.style).backgroundColor).toBeUndefined();
    const selectedLabel = StyleSheet.flatten(screen.getByText('title-a').props.style);
    expect(selectedLabel).toMatchObject({ color: getSawaaRoles('light').feature.foreground, fontFamily: getFontName('ar', '600') });
    expect(StyleSheet.flatten(screen.getByText('title-b').props.style))
      .toMatchObject({ color: colors.ink[500], fontFamily: getFontName('ar', '500') });
  });

  it('uses the selection role in dark mode, where ink turns light', () => {
    mockScheme = 'dark';
    const screen = renderBar(0);
    const [selected] = screen.getAllByRole('tab');
    expect(StyleSheet.flatten(selected.props.style).backgroundColor).toBe(getSawaaRoles('dark').selection.fill);
  });

  it('navigates on press, but not to the focused tab or when the press is prevented', () => {
    const screen = renderBar(0);
    const [first, second] = screen.getAllByRole('tab');
    fireEvent.press(first);
    expect(navigation.navigate).not.toHaveBeenCalled();
    fireEvent.press(second);
    expect(navigation.emit).toHaveBeenCalledWith({ type: 'tabPress', target: 'b-key', canPreventDefault: true });
    expect(navigation.navigate).toHaveBeenCalledWith('b', undefined);
    navigation.navigate.mockClear();
    navigation.emit.mockReturnValue({ defaultPrevented: true });
    fireEvent.press(second);
    expect(navigation.navigate).not.toHaveBeenCalled();
  });

  it('emits tabLongPress', () => {
    const screen = renderBar(0);
    fireEvent(screen.getAllByRole('tab')[1], 'longPress');
    expect(navigation.emit).toHaveBeenCalledWith({ type: 'tabLongPress', target: 'b-key' });
  });

  it('skips routes hidden with href null', () => {
    const screen = renderBar(0, 'c');
    expect(screen.getAllByRole('tab')).toHaveLength(2);
  });

  it('skips routes hidden the way expo-router processes href null (tabBarItemStyle display none)', () => {
    const screen = renderBar(0, 'c', 'processed');
    expect(screen.getAllByRole('tab').map((tab) => tab.props.accessibilityLabel)).toEqual(['title-a', 'title-b']);
  });

  it('keeps every touch target at least 44pt', () => {
    const screen = renderBar(0);
    for (const tab of screen.getAllByRole('tab')) {
      expect(StyleSheet.flatten(tab.props.style).minHeight).toBeGreaterThanOrEqual(44);
    }
  });
});

describe('tabBarIconFor', () => {
  it('tints the template image and picks the selected variant when focused', () => {
    const icon = { default: 1, selected: 2 } as unknown as Parameters<typeof tabBarIconFor>[0];
    const Icon = tabBarIconFor(icon);
    const idle = render(<Icon focused={false} color="idle-color" />).UNSAFE_getByType(require('react-native').Image);
    expect(idle.props.source).toBe(1);
    expect(StyleSheet.flatten(idle.props.style).tintColor).toBe('idle-color');
    const focused = render(<Icon focused color="on-color" />).UNSAFE_getByType(require('react-native').Image);
    expect(focused.props.source).toBe(2);
  });
});
