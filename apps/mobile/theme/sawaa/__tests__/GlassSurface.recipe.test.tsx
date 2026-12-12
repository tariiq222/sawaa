import React from 'react';
import { render } from '@testing-library/react-native';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { GlassSurface } from '../GlassSurface';
import { BlurTarget, BlurTargetProvider } from '../BlurTargetContext';
import { getGlassRecipe } from '../tokens';

let mockReduceTransparency = false;
let mockIncreasedContrast = false;
let mockScheme = 'light';

jest.mock('../../../hooks/useA11y', () => ({
  useReducedTransparency: () => mockReduceTransparency,
  useIncreasedContrast: () => mockIncreasedContrast,
  useReduceMotion: () => false,
}));

jest.mock('../../../theme/useTheme', () => ({
  useTheme: () => ({
    scheme: mockScheme,
    theme: { colors: { surface: '#F7F9FB', textPrimary: '#191C1E' } },
  }),
}));

jest.mock('expo-glass-effect', () => ({
  GlassView: () => null,
  isGlassEffectAPIAvailable: () => true,
  isLiquidGlassAvailable: () => true,
}));

jest.mock('expo-blur', () => {
  const ReactModule = require('react');
  const Native = require('react-native');
  return {
    BlurView: (props: object) => ReactModule.createElement(Native.View, { ...props, testID: 'blur' }),
    BlurTargetView: (props: object) => ReactModule.createElement(Native.View, { ...props, testID: 'blur-target' }),
  };
});

function fillColors(root: ReturnType<typeof render>) {
  return root.UNSAFE_getAllByType(View)
    .map((view) => StyleSheet.flatten(view.props.style)?.backgroundColor)
    .filter(Boolean);
}

describe('GlassSurface recipes', () => {
  beforeEach(() => {
    mockReduceTransparency = false;
    mockIncreasedContrast = false;
    mockScheme = 'light';
  });

  it('renders static glass without a blur view: tint, border and iOS shadow', () => {
    const frost = getGlassRecipe('frost', 'light');
    const screen = render(<GlassSurface recipe="frost" testID="tile"><Text>x</Text></GlassSurface>);
    expect(screen.queryByTestId('blur')).toBeNull();
    expect(fillColors(screen)).toContain(frost.fill);
    const style = StyleSheet.flatten(screen.getByTestId('tile').props.style);
    expect(style.shadowOpacity).toBe(0.14);
    expect(style.elevation).toBeUndefined();
    expect(style.overflow).not.toBe('hidden');
  });

  it('adds real backdrop blur for live surfaces on iOS', () => {
    const screen = render(<GlassSurface recipe="frost" live testID="bar" />);
    expect(screen.getByTestId('blur').props).toMatchObject({ intensity: 22, tint: 'light' });
    expect(screen.getByTestId('blur').props.blurTarget).toBeUndefined();
    expect(fillColors(screen)).toContain(getGlassRecipe('frost', 'light').fill);
  });

  it('uses the dark tint for recipes that sit on dark material', () => {
    const screen = render(<GlassSurface recipe="photoChip" live />);
    expect(screen.getByTestId('blur').props).toMatchObject({ intensity: 16, tint: 'dark' });
  });

  it('never blurs recipes that define no blur', () => {
    const screen = render(<GlassSurface recipe="inset" live />);
    expect(screen.queryByTestId('blur')).toBeNull();
    expect(fillColors(screen)).toContain(getGlassRecipe('inset', 'light').fill);
  });

  it('uses the opaque fallback and its border when transparency is reduced', () => {
    mockReduceTransparency = true;
    const frost = getGlassRecipe('frost', 'light');
    const screen = render(<GlassSurface recipe="frost" live testID="bar" />);
    expect(screen.queryByTestId('blur')).toBeNull();
    expect(fillColors(screen)).toContain(frost.opaque);
    expect(fillColors(screen)).not.toContain(frost.fill);
  });

  it('thickens the border for increased contrast', () => {
    mockIncreasedContrast = true;
    const screen = render(<GlassSurface recipe="tinted" />);
    const border = screen.UNSAFE_getAllByType(View)
      .map((view) => StyleSheet.flatten(view.props.style))
      .find((style) => style?.borderWidth === 2);
    expect(border?.borderColor).toBe(getGlassRecipe('tinted', 'light').foreground);
  });

  it('follows the dark scheme', () => {
    mockScheme = 'dark';
    const screen = render(<GlassSurface recipe="frost" live />);
    expect(screen.getByTestId('blur').props.tint).toBe('dark');
    expect(fillColors(screen)).toContain(getGlassRecipe('frost', 'dark').fill);
  });

  it('keeps pressable recipe surfaces accessible buttons', () => {
    const onPress = jest.fn();
    const screen = render(<GlassSurface recipe="tinted" onPress={onPress} accessibilityLabel="go" />);
    expect(screen.getByRole('button', { name: 'go' })).toBeTruthy();
  });
});

describe('GlassSurface recipes on Android', () => {
  const original = { os: Platform.OS, version: Platform.Version };
  const setPlatform = (version: number) => {
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => 'android' });
    Object.defineProperty(Platform, 'Version', { configurable: true, get: () => version });
  };
  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => original.os });
    Object.defineProperty(Platform, 'Version', { configurable: true, get: () => original.version });
  });

  it('falls back to the raised fill when live has no blur target', () => {
    setPlatform(34);
    const frost = getGlassRecipe('frost', 'light');
    const screen = render(<GlassSurface recipe="frost" live />);
    expect(screen.queryByTestId('blur')).toBeNull();
    expect(fillColors(screen)).toContain(frost.raisedFill);
    expect(StyleSheet.flatten(screen.UNSAFE_getAllByType(View)[0].props.style).elevation).toBeUndefined();
  });

  it('blurs the provided target on Android 12+', () => {
    setPlatform(34);
    const screen = render(
      <BlurTargetProvider>
        <BlurTarget><Text>scroll</Text></BlurTarget>
        <GlassSurface recipe="frost" live />
      </BlurTargetProvider>,
    );
    const blur = screen.getByTestId('blur');
    expect(blur.props.blurMethod).toBe('dimezisBlurViewSdk31Plus');
    expect(blur.props.blurTarget).toHaveProperty('current');
  });

  it('uses the raised fill below Android 12 even with a target', () => {
    setPlatform(30);
    const screen = render(
      <BlurTargetProvider>
        <BlurTarget />
        <GlassSurface recipe="frost" live />
      </BlurTargetProvider>,
    );
    expect(screen.queryByTestId('blur')).toBeNull();
    expect(fillColors(screen)).toContain(getGlassRecipe('frost', 'light').raisedFill);
  });

  it('keeps static glass blur-free', () => {
    setPlatform(34);
    const screen = render(<GlassSurface recipe="frost" />);
    expect(screen.queryByTestId('blur')).toBeNull();
    expect(fillColors(screen)).toContain(getGlassRecipe('frost', 'light').fill);
  });
});
