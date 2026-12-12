import React from 'react';
import { StyleSheet, type ViewStyle } from 'react-native';
import { render } from '@testing-library/react-native';

jest.mock('expo-router', () => require('@/test-utils/tabs-harness').expoRouterMock());
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 20, left: 0, right: 0 }),
}));
jest.mock('@/theme/useTheme', () => ({ useTheme: () => ({ scheme: 'light', theme: { colors: {} } }) }));
jest.mock('@/hooks/useA11y', () => ({ useReduceMotion: () => false }));
jest.mock('@/theme/sawaa/GlassSurface', () => {
  const { View } = require('react-native');
  return { GlassSurface: ({ children, recipe, live, style }: { children: React.ReactNode; recipe?: string; live?: boolean; style?: object }) => (
    <View testID="glass" accessibilityHint={`${recipe}:${live}`} style={style}>{children}</View>
  ) };
});

let mockIsRTL = true;
jest.mock('@/hooks/useDir', () => ({
  useDir: () => ({ isRTL: mockIsRTL, locale: mockIsRTL ? 'ar' : 'en', row: mockIsRTL ? 'row-reverse' : 'row' }),
}));

import { tabsHarness } from '@/test-utils/tabs-harness';
import { getFontName } from '@/theme/fonts';
import { getSawaaColors } from '@/theme/sawaa/tokens';
import EmployeeTabsLayout from '../_layout';

const NAMES = ['today', 'calendar', 'clients', 'profile'];
const LABELS = ['tabs.today', 'tabs.calendar', 'tabs.clients', 'tabs.profile'];

describe('employee tab navigation', () => {
  beforeEach(() => {
    tabsHarness.reset();
    mockIsRTL = true;
  });

  it('declares the four tabs in logical order without a header', () => {
    render(<EmployeeTabsLayout />);
    expect(tabsHarness.screenNames).toEqual(NAMES);
    expect(tabsHarness.screenOptions).toEqual({ headerShown: false });
  });

  it('renders every label as a tab button with the first one selected', () => {
    const screen = render(<EmployeeTabsLayout />);
    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(4);
    LABELS.forEach((label, i) => {
      expect(screen.getByText(label)).toBeTruthy();
      expect(tabs[i].props.accessibilityLabel).toBe(label);
      expect(tabs[i].props.accessibilityState).toEqual({ selected: i === 0 });
    });
  });

  it('uses the live frost glass bar and mirrors the row for Arabic', () => {
    const screen = render(<EmployeeTabsLayout />);
    expect(screen.getByTestId('glass').props.accessibilityHint).toBe('frost:true');
    const row = screen.getByTestId('glass').children[0] as unknown as { props: { style: ViewStyle } };
    expect(StyleSheet.flatten(row.props.style).flexDirection).toBe('row-reverse');
  });

  it('keeps the English visual order', () => {
    mockIsRTL = false;
    const screen = render(<EmployeeTabsLayout />);
    const row = screen.getByTestId('glass').children[0] as unknown as { props: { style: ViewStyle } };
    expect(StyleSheet.flatten(row.props.style).flexDirection).toBe('row');
    expect(tabsHarness.screenNames).toEqual(NAMES);
  });

  it('paints the selected tab as the dark ink pill with the locale font', () => {
    const screen = render(<EmployeeTabsLayout />);
    const [first, second] = screen.getAllByRole('tab');
    expect(StyleSheet.flatten(first.props.style).backgroundColor).toBe(getSawaaColors('light').ink[900]);
    expect(StyleSheet.flatten(second.props.style).backgroundColor).toBeUndefined();
    const label = screen.getByText(LABELS[0]);
    expect(StyleSheet.flatten(label.props.style).fontFamily).toBe(getFontName('ar', '600'));
  });
});
