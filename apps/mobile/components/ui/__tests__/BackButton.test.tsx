import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

let mockRTL = true;

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/theme/useTheme', () => ({
  useTheme: () => ({ scheme: 'light', theme: { colors: { surface: '#F7F9FB', textPrimary: '#191C1E' } } }),
}));
jest.mock('@/hooks/useA11y', () => ({
  useReducedTransparency: () => false,
  useIncreasedContrast: () => false,
  useReduceMotion: () => false,
}));
jest.mock('@/hooks/useDir', () => ({
  useDir: () => ({ isRTL: mockRTL, row: mockRTL ? 'row-reverse' : 'row' }),
}));
jest.mock('expo-glass-effect', () => ({ isGlassEffectAPIAvailable: () => false, isLiquidGlassAvailable: () => false }));
jest.mock('expo-blur', () => {
  const ReactModule = require('react');
  const Native = require('react-native');
  return { BlurView: (props: object) => ReactModule.createElement(Native.View, { ...props, testID: 'blur' }) };
});
jest.mock('lucide-react-native', () => ({
  ChevronLeft: () => require('react').createElement(require('react-native').Text, null, 'left'),
  ChevronRight: () => require('react').createElement(require('react-native').Text, null, 'right'),
}));
jest.mock('expo-haptics', () => ({
  ImpactFeedbackStyle: { Light: 'light' },
  impactAsync: jest.fn(),
}));

import { getGlassRecipe } from '@/theme/sawaa/tokens';
import { BackButton } from '../BackButton';

describe('BackButton', () => {
  beforeEach(() => { mockRTL = true; });

  it('uses the logical RTL back icon and invokes the callback', () => {
    const onPress = jest.fn();
    const screen = render(<BackButton onPress={onPress} />);

    expect(screen.getByText('right')).toBeTruthy();
    expect(screen.getByRole('button')).toHaveProp('accessibilityLabel', 'a11y.buttonBack');
    fireEvent.press(screen.getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('allows a route-specific accessibility label', () => {
    const screen = render(<BackButton onPress={jest.fn()} accessibilityLabel="Close details" />);

    expect(screen.getByRole('button')).toHaveProp('accessibilityLabel', 'Close details');
  });

  it('uses the left arrow in LTR layout', () => {
    mockRTL = false;
    const screen = render(<BackButton onPress={jest.fn()} />);

    expect(screen.getByText('left')).toBeTruthy();
  });

  it('keeps the 44pt frost fallback on iOS without native glass', () => {
    const screen = render(<BackButton onPress={jest.fn()} testID="back" />);
    const style = StyleSheet.flatten(screen.getByTestId('back').props.style);

    expect(style).toMatchObject({ width: 44, height: 44, borderRadius: 22 });
    expect(screen.queryByTestId('blur')).toBeNull();
    expect(getGlassRecipe('frost', 'light').blur).toBeGreaterThan(0);
    expect(render(<BackButton onPress={jest.fn()} live />).getByTestId('blur')).toBeTruthy();
  });
});
