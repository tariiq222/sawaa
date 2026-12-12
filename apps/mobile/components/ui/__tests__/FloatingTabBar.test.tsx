import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';

let mockScheme = 'light';
let mockReduceMotion = false;
let mockSolid = false;
const mockGlass = jest.fn();

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 20, left: 0, right: 0 }),
}));
jest.mock('@/theme/useTheme', () => ({ useTheme: () => ({ scheme: mockScheme, theme: { colors: {} } }) }));
jest.mock('@/hooks/useA11y', () => ({ useReduceMotion: () => mockReduceMotion, useReducedTransparency: () => mockSolid, useIncreasedContrast: () => mockSolid }));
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
import { getSawaaColors } from '@/theme/sawaa/tokens';
import { GlassTabStrip } from '../GlassTabStrip';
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
  mockReduceMotion = false;
  mockSolid = false;
  navigation.emit.mockReset().mockReturnValue({ defaultPrevented: false });
  navigation.navigate.mockReset();
});

describe('FloatingTabBar', () => {
  it('floats a live frost pill 64pt tall above the safe-area inset', () => {
    renderBar();
    const props = mockGlass.mock.calls[0][0];
    expect(props.recipe).toBe('frost');
    expect(props.live).toBe(true);
    expect(props.tint).toBe(getSawaaColors('light').glass.bgStrong);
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

  it('paints the selected tab with a separate lens and idle tabs with secondary text', () => {
    const screen = renderBar(0);
    const colors = getSawaaColors('light');
    const [selected, idle] = screen.getAllByRole('tab');
    expect(StyleSheet.flatten(selected.props.style).backgroundColor).toBeUndefined();
    expect(StyleSheet.flatten(idle.props.style).backgroundColor).toBeUndefined();
    const selectedLabel = StyleSheet.flatten(screen.getByText('title-a').props.style);
    expect(selectedLabel).toMatchObject({ color: colors.ink[900], fontFamily: getFontName('ar', '600') });
    expect(StyleSheet.flatten(screen.getByText('title-b').props.style))
      .toMatchObject({ color: colors.ink[700], fontFamily: getFontName('ar', '500') });
  });

  it('uses light ink over a clear lens in dark mode', () => {
    mockScheme = 'dark';
    const screen = renderBar(0);
    const [selected] = screen.getAllByRole('tab');
    expect(StyleSheet.flatten(selected.props.style).backgroundColor).toBeUndefined();
    expect(screen.getByText('title-a')).toHaveStyle({ color: getSawaaColors('dark').ink[900] });
  });

  it('keeps one floating lens over the actual measured tab, including hidden routes and RTL', () => {
    const screen = renderBar(0, 'b');
    const [right, left] = screen.getAllByRole('tab');
    fireEvent(right, 'layout', { nativeEvent: { layout: { x: 124, y: 0, width: 120, height: 54 } } });
    fireEvent(left, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 120, height: 54 } } });
    expect(screen.getAllByTestId('tab-lens', { includeHiddenElements: true })).toHaveLength(1);
    expect(screen.getByTestId('tab-lens', { includeHiddenElements: true }).props.pointerEvents).toBe('none');
    fireEvent(left, 'pressIn', { nativeEvent: { pageX: 34, pageY: 30 } });
    expect(screen.getAllByTestId('tab-lens', { includeHiddenElements: true })).toHaveLength(1);
    expect(navigation.navigate).not.toHaveBeenCalled();
    fireEvent(left, 'pressOut');
    fireEvent.press(left);
    expect(navigation.navigate).toHaveBeenCalledWith('c', undefined);
  });

  it('tracks a horizontal drag across measured RTL tabs and commits only on release', () => {
    const screen = renderBar(0);
    const track = screen.getByTestId('tab-track');
    const tabs = screen.getAllByRole('tab');
    tabs.forEach((tab, i) => fireEvent(tab, 'layout', { nativeEvent: { layout: { x: 200 - i * 100, y: 0, width: 96, height: 54 } } }));
    const finger = (pageX: number, pageY = 24) => ({ nativeEvent: { pageX, pageY } });
    fireEvent(tabs[0], 'pressIn', finger(244));
    expect(track.props.onMoveShouldSetResponderCapture(finger(243, 52))).toBe(false);
    expect(track.props.onMoveShouldSetResponderCapture(finger(216))).toBe(true);
    fireEvent(track, 'responderGrant', finger(216));
    fireEvent(track, 'responderMove', finger(154));
    expect(navigation.navigate).not.toHaveBeenCalled();
    fireEvent(track, 'responderRelease', finger(54));
    expect(navigation.navigate).toHaveBeenCalledTimes(1);
    expect(navigation.navigate).toHaveBeenCalledWith('c', undefined);
  });

  it('can switch rows instantly with an opaque indicator when accessibility settings request it', () => {
    mockReduceMotion = true;
    mockSolid = true;
    const items = ['a', 'b', 'c'].map(key => ({ key, label: key, onPress: jest.fn(), icon: () => null }));
    const screen = render(<GlassTabStrip items={items} columns={2} selected="a" />);
    const tabs = screen.getAllByRole('tab');
    fireEvent(tabs[0], 'layout', { nativeEvent: { layout: { x: 100, y: 0, width: 100, height: 60 } } });
    fireEvent(tabs[2], 'layout', { nativeEvent: { layout: { x: 0, y: 64, width: 200, height: 60 } } });
    screen.rerender(<GlassTabStrip items={items} columns={2} selected="c" />);
    const lens = screen.getByTestId('tab-lens', { includeHiddenElements: true });
    const style = StyleSheet.flatten(lens.props.style);
    expect(style.width).toBe(200);
    expect(style.transform[0]).toMatchObject({ translateX: 0 });
    expect(style.transform[1]).toMatchObject({ translateY: 64 });
    expect(mockGlass).not.toHaveBeenCalled();
    expect(screen.getAllByRole('tab')[2].props.accessibilityState.selected).toBe(true);
  });

  it('cancels horizontal drags without navigating when the finger leaves the bar', () => {
    const screen = renderBar(0);
    const track = screen.getByTestId('tab-track');
    const start = screen.getAllByRole('tab')[0];
    fireEvent(start, 'layout', { nativeEvent: { layout: { x: 200, y: 0, width: 96, height: 54 } } });
    fireEvent(start, 'pressIn', { nativeEvent: { pageX: 242, pageY: 24 } });
    fireEvent(track, 'responderGrant', { nativeEvent: { pageX: 210, pageY: 24 } });
    fireEvent(track, 'responderRelease', { nativeEvent: { pageX: 80, pageY: 105 } });
    expect(navigation.emit).not.toHaveBeenCalled();
    expect(navigation.navigate).not.toHaveBeenCalled();
  });

  it('navigates on press, but not to the focused tab or when the press is prevented', () => {
    const screen = renderBar(0);
    const [first, second] = screen.getAllByRole('tab');
    fireEvent.press(first);
    expect(navigation.emit).toHaveBeenCalledWith({ type: 'tabPress', target: 'a-key', canPreventDefault: true });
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

it('gets out of the way of the Android keyboard and returns on dismissal', () => {
  const { Keyboard, Platform } = require('react-native') as typeof import('react-native');
  const original = Platform.OS;
  const listeners = jest.spyOn(Keyboard, 'addListener');
  try {
    Platform.OS = 'android';
    const view = renderBar();
    const emit = (name: string) => {
      const listener = listeners.mock.calls.find(([event]) => event === name)?.[1];
      expect(listener).toBeDefined();
      act(() => listener?.({} as import('react-native').KeyboardEvent));
    };
    emit('keyboardDidShow');
    expect(view.queryByRole('tablist')).toBeNull();
    expect(view.queryAllByRole('tab')).toHaveLength(0);
    emit('keyboardDidHide');
    expect(view.getAllByRole('tab')).toHaveLength(3);
  } finally {
    Platform.OS = original;
    listeners.mockRestore();
  }
});
