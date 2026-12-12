import React from 'react';
import { StyleSheet, View , type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { render } from '@testing-library/react-native';
import { Check } from 'lucide-react-native';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, options?: { label?: string }) => `${key}|${options?.label ?? ''}` }),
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

import { getGlassRecipe, getSawaaColors, getSawaaRoles } from '@/theme/sawaa/tokens';
import { StepIndicator } from '../StepIndicator';

const flat = (node: { props: { style?: unknown } }): ViewStyle & TextStyle =>
  (StyleSheet.flatten(node.props.style as StyleProp<ViewStyle & TextStyle>) ?? {}) as ViewStyle & TextStyle;
const labels = ['الخدمة', 'الموعد', 'التأكيد'];

describe('StepIndicator', () => {
  it('announces each step with its state', () => {
    const view = render(<StepIndicator labels={labels} current={1} />);
    expect(view.getByTestId('step-0')).toHaveProp('accessibilityLabel', 'a11y.stepDone|الخدمة');
    expect(view.getByTestId('step-1')).toHaveProp('accessibilityLabel', 'a11y.stepCurrent|الموعد');
    expect(view.getByTestId('step-2')).toHaveProp('accessibilityLabel', 'a11y.stepUpcoming|التأكيد');
    expect(view.getByTestId('step-1')).toHaveProp('accessibilityState', { selected: true });
    expect(view.getByTestId('step-0')).toHaveProp('accessibilityState', { selected: false });
  });

  it('styles done, current and upcoming steps differently', () => {
    const view = render(<StepIndicator labels={labels} current={1} />);
    const roles = getSawaaRoles('light');
    const done = flat(view.getByTestId('step-0'));
    expect(done.backgroundColor).toBe(roles.selection.fill);
    expect(done.height).toBe(34);
    expect(flat(view.getByText('الخدمة')).color).toBe(roles.selection.foreground);
    expect(view.UNSAFE_getAllByType(Check)).toHaveLength(1);

    expect(flat(view.getByText('الموعد')).color).toBe(getGlassRecipe('tinted', 'light').foreground);
    const currentFills = view.UNSAFE_getAllByType(View).map((node: { props: { style?: unknown } }) => flat(node).backgroundColor);
    expect(currentFills).toContain(getGlassRecipe('tinted', 'light').fill);

    expect(flat(view.getByTestId('step-2')).backgroundColor).toBe(roles.surface);
    expect(flat(view.getByText('التأكيد')).color).toBe(getSawaaColors('light').ink[500]);
  });

  it('has no done step on the first step and all done past the end', () => {
    expect(render(<StepIndicator labels={labels} current={0} />).UNSAFE_queryAllByType(Check)).toHaveLength(0);
    expect(render(<StepIndicator labels={labels} current={3} />).UNSAFE_queryAllByType(Check)).toHaveLength(3);
  });
});
