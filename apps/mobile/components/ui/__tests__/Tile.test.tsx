import React from 'react';
import { StyleSheet, Text , type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

jest.mock('@/theme/useTheme', () => ({
  useTheme: () => ({ scheme: 'light', theme: { colors: { surface: '#F7F9FB', textPrimary: '#191C1E' } } }),
}));
jest.mock('@/hooks/useA11y', () => ({
  useReducedTransparency: () => false,
  useIncreasedContrast: () => false,
  useReduceMotion: () => false,
}));

import { getGlassRecipe, getSawaaRoles, sawaaRadius } from '@/theme/sawaa/tokens';
import { Tile } from '../Tile';

const flat = (node: { props: { style?: unknown } }): ViewStyle & TextStyle =>
  (StyleSheet.flatten(node.props.style as StyleProp<ViewStyle & TextStyle>) ?? {}) as ViewStyle & TextStyle;

describe('Tile', () => {
  it('renders a solid tile on the surface role with the tile radius', () => {
    const view = render(<Tile testID="tile"><Text>مرحبا</Text></Tile>);
    const style = flat(view.getByTestId('tile'));
    expect(view.getByText('مرحبا')).toBeTruthy();
    expect(style.backgroundColor).toBe(getSawaaRoles('light').surface);
    expect(style.borderRadius).toBe(sawaaRadius.tile);
    expect(sawaaRadius.tile).toBe(28);
  });

  it('renders the feature variant on the deep teal fill', () => {
    const view = render(<Tile variant="feature" testID="tile"><Text>x</Text></Tile>);
    expect(flat(view.getByTestId('tile')).backgroundColor).toBe(getSawaaRoles('light').feature.fill);
  });

  it('renders the glass variant as static frost glass without blur', () => {
    const view = render(<Tile variant="glass" testID="tile" padding={20}><Text>x</Text></Tile>);
    const fills = view.UNSAFE_getAllByType(require('react-native').View)
      .map((node: { props: { style?: unknown } }) => flat(node).backgroundColor);
    expect(fills).toContain(getGlassRecipe('frost', 'light').fill);
    expect(flat(view.getByTestId('tile')).borderRadius).toBe(sawaaRadius.tile);
  });

  it.each(['solid', 'feature', 'glass'] as const)('presses as an accessible button (%s)', (variant) => {
    const onPress = jest.fn();
    const view = render(<Tile variant={variant} onPress={onPress} accessibilityLabel="فتح"><Text>x</Text></Tile>);
    const button = view.getByRole('button', { name: 'فتح' });
    fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is not a button without onPress', () => {
    const view = render(<Tile><Text>x</Text></Tile>);
    expect(view.queryByRole('button')).toBeNull();
  });

  it('does not press when disabled', () => {
    const onPress = jest.fn();
    const view = render(<Tile onPress={onPress} disabled accessibilityLabel="فتح"><Text>x</Text></Tile>);
    fireEvent.press(view.getByRole('button', { name: 'فتح' }));
    expect(onPress).not.toHaveBeenCalled();
  });
});
