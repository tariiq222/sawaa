import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';

const mockFamilies = jest.fn();
jest.mock('@/hooks/queries', () => ({ usePackageFamilies: () => mockFamilies() }));
jest.mock('expo-router', () => require('@/test-utils/tabs-harness').expoRouterMock());
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 20, left: 0, right: 0 }),
}));
jest.mock('@/theme/useTheme', () => ({ useTheme: () => ({ scheme: 'light', theme: { colors: {} } }) }));
jest.mock('@/hooks/useA11y', () => ({ useReduceMotion: () => false, useReducedTransparency: () => false, useIncreasedContrast: () => false }));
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
import ClientTabsLayout from '../_layout';

const NAMES = ['home', 'clinics-tab', 'specialists-tab', 'packages-tab', 'appointments'];
const LABELS = ['tabs.home', 'clinics.title', 'guest.therapists', 'guest.packages', 'tabs.myAppointments'];

describe('client tab navigation', () => {
  beforeEach(() => {
    mockFamilies.mockReturnValue({ data: [{ id: 'active', options: [{ id: 'offer' }] }] });
    tabsHarness.reset();
    mockIsRTL = true;
  });

  it('declares the five tabs in logical order without a header', () => {
    render(<ClientTabsLayout />);
    expect(tabsHarness.screenNames).toEqual(NAMES);
    expect(tabsHarness.screenOptions).toEqual({ headerShown: false });
  });

  it('renders every label as a tab button with the first one selected', () => {
    const screen = render(<ClientTabsLayout />);
    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(5);
    LABELS.forEach((label, i) => {
      expect(screen.getByText(label)).toBeTruthy();
      expect(tabs[i].props.accessibilityLabel).toBe(label);
      expect(tabs[i].props.accessibilityState).toEqual({ selected: i === 0 });
    });
  });

  it('hides an empty catalog, restores active offers and keeps failed reads reachable', () => {
    mockFamilies.mockReturnValue({ data: [] });
    const screen = render(<ClientTabsLayout />);
    expect(screen.queryByText('guest.packages')).toBeNull();
    expect(screen.getAllByRole('tab')).toHaveLength(4);
    expect(screen.getByText('tabs.myAppointments')).toBeTruthy();
    mockFamilies.mockReturnValue({ data: [{ isPublic: false, options: [{}] }, { options: [] }] });
    screen.rerender(<ClientTabsLayout />);
    expect(screen.queryByText('guest.packages')).toBeNull();
    mockFamilies.mockReturnValue({ data: [{ isActive: true, options: [{ id: 'option' }] }] });
    screen.rerender(<ClientTabsLayout />);
    expect(screen.getAllByRole('tab')).toHaveLength(5);
    mockFamilies.mockReturnValue({ data: undefined, isError: true });
    screen.rerender(<ClientTabsLayout />);
    expect(screen.getByText('guest.packages')).toBeTruthy();
  });

  it('uses the live frost glass bar and mirrors the row for Arabic', () => {
    const screen = render(<ClientTabsLayout />);
    expect(screen.getByTestId('glass').props.accessibilityHint).toBe('frost:true');
    const row = screen.getByTestId('tab-track');
    expect(StyleSheet.flatten(row.props.style).flexDirection).toBe('row-reverse');
  });

  it('keeps the English visual order', () => {
    mockIsRTL = false;
    const screen = render(<ClientTabsLayout />);
    const row = screen.getByTestId('tab-track');
    expect(StyleSheet.flatten(row.props.style).flexDirection).toBe('row');
    expect(tabsHarness.screenNames).toEqual(NAMES);
  });

  it('uses transparent tab targets and the selected locale font', () => {
    const screen = render(<ClientTabsLayout />);
    const [first, second] = screen.getAllByRole('tab');
    expect(StyleSheet.flatten(first.props.style).backgroundColor).toBeUndefined();
    expect(StyleSheet.flatten(second.props.style).backgroundColor).toBeUndefined();
    const label = screen.getByText(LABELS[0]);
    expect(StyleSheet.flatten(label.props.style).fontFamily).toBe(getFontName('ar', '600'));
  });
});
