import React from 'react';
import { render } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';
import { Stop } from 'react-native-svg';
import { AquaBackground } from '../AquaBackground';
import { ambientBlobs, getSawaaRoles } from '../tokens';

// The ambient layer is hidden from assistive tech on purpose, so queries must opt in.
const HIDDEN = { includeHiddenElements: true };

let mockScheme = 'light';
let mockIsHydrated: boolean | undefined;
jest.mock('../../useTheme', () => ({ useTheme: () => ({ scheme: mockScheme, isHydrated: mockIsHydrated }) }));

function blobPeakOpacities(screen: ReturnType<typeof render>) {
  // Each blob gradient starts with its peak-opacity stop.
  return screen.UNSAFE_getAllByType(Stop)
    .filter((stop) => stop.props.offset === '0')
    .map((stop) => stop.props.stopOpacity);
}

describe('AquaBackground appearance', () => {
  beforeEach(() => { mockScheme = 'light'; mockIsHydrated = undefined; });

  it('paints the brand ground with three decorative, noninteractive ambient blobs', () => {
    const screen = render(<AquaBackground testID="ground"><Text>المحتوى</Text></AquaBackground>);
    expect(StyleSheet.flatten(screen.getByTestId('ground').props.style).backgroundColor).toBe('#EEF3F2');
    const ambient = screen.getByTestId('aqua-ambient', HIDDEN);
    expect(ambient.props.pointerEvents).toBe('none');
    expect(ambient.props.accessibilityElementsHidden).toBe(true);
    expect(ambient.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(blobPeakOpacities(screen)).toEqual([0.29, 0.19, 0.26]);
    expect(screen.getByText('المحتوى')).toBeTruthy();
  });

  it('keeps the ambient blobs physically placed and unmirrored', () => {
    expect(ambientBlobs.light.map(({ top, bottom, left, right }) => ({ top, bottom, left, right }))).toEqual([
      { top: -80, bottom: undefined, left: undefined, right: -70 },
      { top: 320, bottom: undefined, left: -150, right: undefined },
      { top: undefined, bottom: -60, left: undefined, right: 40 },
    ]);
  });

  it('switches to the dark ground with softer blobs when the theme changes', () => {
    const screen = render(<AquaBackground testID="ground" />);
    mockScheme = 'dark';
    screen.rerender(<AquaBackground testID="ground" />);
    expect(StyleSheet.flatten(screen.getByTestId('ground').props.style).backgroundColor)
      .toBe(getSawaaRoles('dark').background);
    const light = ambientBlobs.light.map((blob) => blob.opacity);
    blobPeakOpacities(screen).forEach((opacity, index) => expect(opacity).toBeLessThan(light[index]));
  });

  it.each(['aqua', 'dark'] as const)('defers %s decoration until hydration while keeping content visible', variant => {
    mockIsHydrated = false;
    const screen = render(<AquaBackground variant={variant}><Text>المحتوى</Text></AquaBackground>);
    expect(screen.queryByTestId('aqua-ambient', HIDDEN)).toBeNull();
    expect(screen.getByText('المحتوى')).toBeTruthy();
    mockScheme = 'dark';
    mockIsHydrated = true;
    screen.rerender(<AquaBackground variant={variant}><Text>المحتوى</Text></AquaBackground>);
    expect(screen.getByTestId('aqua-ambient', HIDDEN)).toBeTruthy();
    expect(screen.getByText('المحتوى')).toBeTruthy();
  });

  it('honors an explicit dark appearance while the system theme is light', () => {
    const screen = render(<AquaBackground variant="dark" testID="ground" />);
    expect(StyleSheet.flatten(screen.getByTestId('ground').props.style).backgroundColor)
      .toBe(getSawaaRoles('dark').background);
    expect(blobPeakOpacities(screen)).toEqual(ambientBlobs.dark.map((blob) => blob.opacity));
  });
});
