import React from 'react';
import { Platform } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import type { FloatingTabBarProps } from '../FloatingTabBar';

jest.mock('expo', () => ({
  requireOptionalNativeModule: (name: string) => name === 'SawaaTabs' ? {} : null,
  requireNativeView: (name: string) => {
    if (name !== 'SawaaTabs') throw Error(name);
    return require('react-native').View;
  },
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: 32 }) }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/theme/useTheme', () => ({ useTheme: () => ({ scheme: 'light' }) }));
jest.mock('@/hooks/useDir', () => ({ useDir: () => ({ isRTL: true, locale: 'ar', row: 'row-reverse' }) }));

const original = Object.getOwnPropertyDescriptor(Platform, 'Version')!;
Object.defineProperty(Platform, 'Version', { configurable: true, value: '26.5' });
const { FloatingTabBar } = require('../FloatingTabBar') as typeof import('../FloatingTabBar');
Object.defineProperty(Platform, 'Version', original);

it('gives all five visitor tabs distinct UIKit symbols and dispatches selection', () => {
  const routes = ['home', 'clinics-tab', 'specialists-tab', 'packages-tab', 'appointments'].map(name => ({ name, key: name }));
  const descriptors = Object.fromEntries(routes.map(route => [route.key, { options: { title: route.name } }]));
  const navigation = { emit: jest.fn(() => ({ defaultPrevented: false })), navigate: jest.fn() };
  const props = { state: { routes, index: 0 }, descriptors, navigation } as unknown as FloatingTabBarProps;
  const screen = render(<FloatingTabBar {...props} />);
  const bar = screen.getByTestId('navigation-tabs');
  expect(bar.props.rtl).toBe(true);
  expect(bar.props.tabs.map((item: { symbol: string }) => item.symbol))
    .toEqual(['house', 'cross.case', 'person.2', 'ticket', 'calendar']);
  fireEvent(bar, 'tabSelect', { nativeEvent: { key: 'specialists-tab' } });
  expect(navigation.navigate).toHaveBeenCalledWith('specialists-tab', undefined);
});

it('keeps hidden routes out of UIKit and lets the router cancel a selection', () => {
  const routes = ['home', 'appointments', 'hidden'].map(name => ({ name, key: 'key-' + name }));
  const descriptors = Object.fromEntries(routes.map(route => [route.key, {
    options: { title: route.name, ...(route.name === 'hidden' ? { href: null } : {}) },
  }]));
  const navigation = { emit: jest.fn().mockReturnValueOnce({ defaultPrevented: true })
    .mockReturnValue({ defaultPrevented: false }), navigate: jest.fn() };
  const props = { state: { routes, index: 0 }, descriptors, navigation } as unknown as FloatingTabBarProps;
  const screen = render(<FloatingTabBar {...props} />);
  const bar = screen.getByTestId('navigation-tabs');
  expect(bar.props.tabs).toHaveLength(2);
  expect(bar.props.selectedKey).toBe('key-home');
  expect(screen.queryByTestId('tab-track')).toBeNull();
  const selection = { nativeEvent: { key: 'key-appointments' } };
  fireEvent(bar, 'tabSelect', selection);
  expect(navigation.navigate).not.toHaveBeenCalled();
  fireEvent(screen.getByTestId('navigation-tabs'), 'tabSelect', selection);
  expect(navigation.navigate).toHaveBeenCalledWith('appointments', undefined);
});
