import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import type { DirState } from '@/hooks/useDir';

jest.mock('@/theme/useTheme', () => ({ useTheme: () => ({ scheme: 'light' }) }));
jest.mock('@/hooks/useA11y', () => ({ useReduceMotion: () => true, useReducedTransparency: () => false }));
jest.mock('@/theme/components/Glass', () => ({ Glass: ({ children }: React.PropsWithChildren) => require('react').createElement(require('react-native').View, null, children) }));
jest.mock('react-native-reanimated', () => { const animation = { delay: () => animation, duration: () => animation, easing: () => animation }; return { __esModule: true, default: { View: require('react-native').View }, FadeInDown: animation, Easing: { out: () => undefined, cubic: undefined } }; });
import { PaymentOptionCell } from '../PaymentOptionCell';
import { PaymentMethods } from '../PaymentMethods';

const dir: DirState = { locale: 'en', isRTL: false, row: 'row', rowReverse: 'row-reverse', textAlign: 'left', alignStart: 'flex-start', alignEnd: 'flex-end', writingDirection: 'ltr', iconScaleX: 1 };

describe('PaymentOptionCell', () => {
  it('is a radio with its label and selected state, and fires onPress', () => {
    const onPress = jest.fn();
    const screen = render(
      <PaymentOptionCell label="Cards" description="Visa, Mastercard" selected={false} onPress={onPress} accessibilityLabel="Cards" dir={dir} />,
    );
    const radio = screen.getByRole('radio', { name: 'Cards' });
    expect(radio).toHaveProp('accessibilityState', { selected: false, checked: false });
    expect(screen.getByText('Visa, Mastercard')).toBeTruthy();
    fireEvent.press(radio);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('reports the selected state', () => {
    const screen = render(<PaymentOptionCell label="Cards" selected onPress={jest.fn()} accessibilityLabel="Cards" dir={dir} />);
    expect(screen.getByRole('radio', { name: 'Cards' })).toHaveProp('accessibilityState', { selected: true, checked: true });
  });
});

describe('PaymentMethods', () => {
  it('renders nothing for an empty list', () => {
    const screen = render(<PaymentMethods methods={[]} selected="card" onSelect={jest.fn()} dir={dir} />);
    expect(screen.toJSON()).toBeNull();
  });
});

it('exposes the radio checked state to assistive technology in both directions', () => {
  const renderChoice = (selected: boolean) => (
    <PaymentOptionCell label="Bank" selected={selected} onPress={jest.fn()} accessibilityLabel="Bank" dir={dir} />
  );
  const screen = render(renderChoice(false));
  expect(screen.getByRole('radio', { checked: false })).toBeTruthy();
  screen.rerender(renderChoice(true));
  expect(screen.getByRole('radio', { checked: true })).toBeTruthy();
});
