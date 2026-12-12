import React from 'react';
import { StyleSheet, Text , type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

// Exercise the non-Liquid-Glass rendering path. Native iOS is covered by GlassSurface.recipe.
jest.mock('expo-glass-effect', () => ({ isGlassEffectAPIAvailable: () => false, isLiquidGlassAvailable: () => false }));
jest.mock('@/theme/useTheme', () => ({
  useTheme: () => ({ scheme: 'light', theme: { colors: { surface: '#F7F9FB', textPrimary: '#191C1E' } } }),
}));
jest.mock('@/hooks/useA11y', () => ({
  useReducedTransparency: () => false,
  useIncreasedContrast: () => false,
  useReduceMotion: () => false,
}));
jest.mock('@/hooks/useDir', () => ({
  useDir: () => ({ locale: 'ar', isRTL: true, row: 'row-reverse', textAlign: 'right', alignStart: 'flex-end', writingDirection: 'rtl' }),
}));
jest.mock('expo-blur', () => {
  const ReactModule = require('react');
  const Native = require('react-native');
  return { BlurView: (props: object) => ReactModule.createElement(Native.View, { ...props, testID: 'blur' }) };
});

import { getGlassRecipe } from '@/theme/sawaa/tokens';
import { IconButton } from '../IconButton';

const flat = (node: { props: { style?: unknown } }): ViewStyle & TextStyle =>
  (StyleSheet.flatten(node.props.style as StyleProp<ViewStyle & TextStyle>) ?? {}) as ViewStyle & TextStyle;

describe('IconButton', () => {
  it('is a 44pt round button with the required accessibility label', () => {
    const onPress = jest.fn();
    const view = render(<IconButton icon={<Text>i</Text>} accessibilityLabel="الإشعارات" onPress={onPress} testID="btn" />);
    const style = flat(view.getByTestId('btn'));
    expect(style.width).toBe(44);
    expect(style.height).toBe(44);
    expect(style.borderRadius).toBe(22);
    fireEvent.press(view.getByRole('button', { name: 'الإشعارات' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('hands the frost foreground to a render-prop icon', () => {
    const icon = jest.fn(() => <Text>i</Text>);
    render(<IconButton icon={icon} accessibilityLabel="x" onPress={jest.fn()} />);
    expect(icon).toHaveBeenCalledWith(getGlassRecipe('frost', 'light').foreground);
  });

  it('is static by default and blurs only with live', () => {
    const still = render(<IconButton icon={<Text>i</Text>} accessibilityLabel="x" onPress={jest.fn()} />);
    expect(still.queryByTestId('blur')).toBeNull();
    const live = render(<IconButton live icon={<Text>i</Text>} accessibilityLabel="x" onPress={jest.fn()} />);
    expect(live.getByTestId('blur')).toBeTruthy();
  });

  it('shows the badge dot only when asked', () => {
    expect(render(<IconButton icon={<Text>i</Text>} accessibilityLabel="x" />).queryByTestId('icon-button-badge')).toBeNull();
    expect(render(<IconButton badge icon={<Text>i</Text>} accessibilityLabel="x" />).getByTestId('icon-button-badge')).toBeTruthy();
  });

  it('does not press when disabled', () => {
    const onPress = jest.fn();
    const view = render(<IconButton disabled icon={<Text>i</Text>} accessibilityLabel="x" onPress={onPress} />);
    fireEvent.press(view.getByRole('button', { name: 'x' }));
    expect(onPress).not.toHaveBeenCalled();
  });
});
