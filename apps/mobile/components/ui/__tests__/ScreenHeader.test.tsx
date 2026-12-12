import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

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
  useDir: () => ({ locale: 'ar', isRTL: true, row: 'row-reverse', textAlign: 'right', alignStart: 'flex-end', writingDirection: 'rtl' }),
}));
jest.mock('@/theme/fonts', () => ({ getFontName: () => 'System' }));
jest.mock('expo-haptics', () => ({ ImpactFeedbackStyle: { Light: 'light' }, impactAsync: jest.fn() }));

import { sawaaType } from '@/theme/sawaa/tokens';
import { ScreenHeader } from '../ScreenHeader';

describe('ScreenHeader', () => {
  it('shows a start-aligned flow title with the header role', () => {
    const screen = render(<ScreenHeader title="الأخصائيون" onBack={jest.fn()} />);
    const title = screen.getByRole('header');
    expect(title).toHaveTextContent('الأخصائيون');
    expect(StyleSheet.flatten(title.props.style)).toMatchObject({
      textAlign: 'right',
      fontSize: sawaaType.flowTitle.fontSize,
      lineHeight: sawaaType.flowTitle.lineHeight,
    });
  });

  it('forwards back presses from the glass back button', () => {
    const onBack = jest.fn();
    const screen = render(<ScreenHeader title="الأخصائيون" onBack={onBack} />);
    fireEvent.press(screen.getByRole('button', { name: 'a11y.buttonBack' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('renders the end slot only when given', () => {
    expect(render(<ScreenHeader title="t" onBack={jest.fn()} />).queryByText('end')).toBeNull();
    const withEnd = render(<ScreenHeader title="t" onBack={jest.fn()} end={<Text>end</Text>} />);
    expect(withEnd.getByText('end')).toBeTruthy();
  });
});
