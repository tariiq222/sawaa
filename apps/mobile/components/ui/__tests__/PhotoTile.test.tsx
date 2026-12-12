import React from 'react';
import { Image, StyleSheet, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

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

import { getGlassRecipe, getSawaaRoles, sawaaRadius } from '@/theme/sawaa/tokens';
import { PhotoTile } from '../PhotoTile';

const flat = (node: { props: { style?: unknown } }): ViewStyle & TextStyle =>
  (StyleSheet.flatten(node.props.style as StyleProp<ViewStyle & TextStyle>) ?? {}) as ViewStyle & TextStyle;
const photo = { uri: 'https://cdn.example/a.jpg' };

describe('PhotoTile', () => {
  it('draws a full-bleed cover image at the requested height with the tile radius', () => {
    const view = render(<PhotoTile source={photo} height={120} testID="tile" />);
    const image = view.UNSAFE_getByType(Image);
    expect(image.props.resizeMode).toBe('cover');
    expect(image.props.source).toEqual(photo);
    expect(flat(image)).toMatchObject({ width: '100%', height: '100%' });
    const style = flat(view.getByTestId('tile'));
    expect(style.height).toBe(120);
    expect(style.borderRadius).toBe(sawaaRadius.tile);
  });

  it('uses the aspect ratio instead of a fixed height when given', () => {
    const view = render(<PhotoTile source={photo} aspectRatio={2} testID="tile" />);
    const style = flat(view.getByTestId('tile'));
    expect(style.aspectRatio).toBe(2);
    expect(style.height).toBeUndefined();
  });

  it('anchors a name chip on the photo, at least 32pt tall, with the photoChip recipe', () => {
    const view = render(<PhotoTile source={photo} label="د. سارة" />);
    const label = view.getByText('د. سارة');
    expect(flat(label).color).toBe(getGlassRecipe('photoChip', 'light').foreground);
    const styles = view.UNSAFE_getAllByType(require('react-native').View)
      .map((node: { props: { style?: unknown } }) => flat(node));
    expect(styles.some((style) => Number(style.minHeight ?? 0) >= 32)).toBe(true);
    const fills = styles.map((style) => style.backgroundColor);
    expect(fills).toContain(getGlassRecipe('photoChip', 'light').fill);
  });

  it('falls back to a deep teal tile showing the label when there is no source', () => {
    const view = render(<PhotoTile label="د. سارة" testID="tile" />);
    expect(view.UNSAFE_queryByType(Image)).toBeNull();
    expect(flat(view.getByTestId('tile')).backgroundColor).toBe(getSawaaRoles('light').feature.fill);
    expect(flat(view.getByText('د. سارة')).color).toBe(getSawaaRoles('light').feature.foreground);
  });

  it.each([photo, null])('fits a long clinic name to one line and keeps the full accessible name', source => {
    const name = 'عيادة التوافق والتكيف';
    const view = render(<PhotoTile source={source} label={name} onPress={jest.fn()} />);
    expect(view.getByText(name).props).toMatchObject({ numberOfLines: 1, adjustsFontSizeToFit: true });
    expect(view.getByRole('button', { name })).toBeTruthy();
  });

  it('presses as a button labelled by accessibilityLabel or the label', () => {
    const onPress = jest.fn();
    const view = render(<PhotoTile source={photo} label="د. سارة" onPress={onPress} />);
    fireEvent.press(view.getByRole('button', { name: 'د. سارة' }));
    expect(onPress).toHaveBeenCalledTimes(1);
    const custom = render(<PhotoTile source={photo} label="د. سارة" onPress={onPress} accessibilityLabel="ملف المختص" />);
    expect(custom.getByRole('button', { name: 'ملف المختص' })).toBeTruthy();
  });

  it('is not a button without onPress', () => {
    const view = render(<PhotoTile source={photo} />);
    expect(view.queryByRole('button')).toBeNull();
  });
});
