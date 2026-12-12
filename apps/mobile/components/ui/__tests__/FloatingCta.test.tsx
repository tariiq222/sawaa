import React from 'react';
import { StyleSheet, Text, View , type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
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
jest.mock('@/theme/fonts', () => ({ getFontName: () => 'System' }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 34 }) }));
jest.mock('expo-blur', () => {
  const ReactModule = require('react');
  const Native = require('react-native');
  return { BlurView: (props: object) => ReactModule.createElement(Native.View, { ...props, testID: 'blur' }) };
});

import { getGlassRecipe, sawaaRadius } from '@/theme/sawaa/tokens';
import { FloatingActionBar } from '../FloatingActionBar';
import { FloatingCta } from '../FloatingCta';

const flat = (node: { props: { style?: unknown } }): ViewStyle & TextStyle =>
  (StyleSheet.flatten(node.props.style as StyleProp<ViewStyle & TextStyle>) ?? {}) as ViewStyle & TextStyle;

describe('FloatingCta', () => {
  it('is a live frost sheet with 12pt side margins above the bottom safe area', () => {
    const view = render(<FloatingCta><Text>Continue</Text></FloatingCta>);
    const wrap = flat(view.getByTestId('floating-cta'));
    expect(wrap.paddingHorizontal).toBe(12);
    expect(wrap.paddingBottom).toBe(34);
    expect(view.getByText('Continue')).toBeTruthy();
    expect(view.getByTestId('blur')).toBeTruthy();
    const fills = view.UNSAFE_getAllByType(View).map((node: { props: { style?: unknown } }) => flat(node).backgroundColor);
    expect(fills).toContain(getGlassRecipe('frost', 'light').fill);
    expect(sawaaRadius.tile).toBe(28);
  });

  it('shows the summary row above the action', () => {
    const view = render(
      <FloatingCta summary={{ label: 'المبلغ', value: '150 ر.س' }}><Text>Continue</Text></FloatingCta>,
    );
    expect(view.getByText('المبلغ')).toBeTruthy();
    expect(view.getByText('150 ر.س')).toBeTruthy();
  });

  it('shows a secondary text button below the action and presses it', () => {
    const onPress = jest.fn();
    const view = render(
      <FloatingCta secondaryAction={{ label: 'تغيير الوقت', onPress }}><Text>Continue</Text></FloatingCta>,
    );
    fireEvent.press(view.getByRole('button', { name: 'تغيير الوقت' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('omits the summary and secondary slots by default', () => {
    const view = render(<FloatingCta><Text>Continue</Text></FloatingCta>);
    expect(view.queryByRole('button')).toBeNull();
  });
});

describe('FloatingActionBar', () => {
  it('lays children out in one logical row inside the sheet and reports height', () => {
    const onHeightChange = jest.fn();
    const view = render(
      <FloatingActionBar onHeightChange={onHeightChange}><Text>أول</Text><Text>ثان</Text></FloatingActionBar>,
    );
    expect(view.getByText('أول')).toBeTruthy();
    const rows = view.UNSAFE_getAllByType(View).map((node: { props: { style?: unknown } }) => flat(node))
      .filter((style) => style.flexDirection === 'row-reverse' && style.gap === 12);
    expect(rows.length).toBeGreaterThan(0);
    fireEvent(view.getByTestId('floating-cta'), 'layout', { nativeEvent: { layout: { width: 320, height: 120, x: 0, y: 0 } } });
    expect(onHeightChange).toHaveBeenCalledWith(120);
  });

  it('accepts the legacy props', () => {
    const view = render(
      <FloatingActionBar variant="strong" allowOverflow opaqueBackdrop><Text>x</Text></FloatingActionBar>,
    );
    expect(view.getByText('x')).toBeTruthy();
  });
});
