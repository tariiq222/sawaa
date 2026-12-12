import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { Trash2 } from 'lucide-react-native';

jest.mock('@/theme/useTheme', () => ({
  useTheme: () => ({ scheme: 'light', theme: require('@/theme/tokens').buildTheme(null, 'light') }),
}));
jest.mock('@/hooks/useDir', () => ({
  useDir: () => ({ locale: 'ar', isRTL: true, row: 'row-reverse', textAlign: 'right', writingDirection: 'rtl' }),
}));
jest.mock('@/hooks/useA11y', () => ({
  useReduceMotion: () => true,
  useReducedTransparency: () => false,
  useIncreasedContrast: () => false,
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));

import { sawaaRadius } from '@/theme/sawaa/tokens';
import { ConfirmSheet } from '../ConfirmSheet';

const base = {
  visible: true, icon: Trash2, title: 'حذف الحساب', body: 'تأكيد الحذف',
  confirmLabel: 'حذف', cancelLabel: 'إلغاء',
};

describe('ConfirmSheet', () => {
  it('confirms and cancels through its buttons', () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    const view = render(<ConfirmSheet {...base} onConfirm={onConfirm} onCancel={onCancel} />);
    fireEvent.press(view.getByRole('button', { name: 'حذف' }));
    fireEvent.press(view.getByRole('button', { name: 'إلغاء' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('keeps confirm disabled until the phrase matches', () => {
    const onConfirm = jest.fn();
    const view = render(
      <ConfirmSheet {...base} confirmPhrase="حذف" confirmPhraseLabel="اكتب كلمة حذف" onConfirm={onConfirm} onCancel={jest.fn()} />,
    );
    fireEvent.press(view.getByRole('button', { name: 'حذف' }));
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.changeText(view.getByLabelText('اكتب كلمة حذف'), 'حذف');
    fireEvent.press(view.getByRole('button', { name: 'حذف' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('locks both actions while busy', () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    const view = render(<ConfirmSheet {...base} busy onConfirm={onConfirm} onCancel={onCancel} />);
    fireEvent.press(view.getByRole('button', { name: 'حذف' }));
    fireEvent.press(view.getByRole('button', { name: 'إلغاء' }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('uses the tile radius on the sheet top corners', () => {
    const view = render(<ConfirmSheet {...base} onConfirm={jest.fn()} onCancel={jest.fn()} />);
    const sheet = view.UNSAFE_getAllByType(require('react-native').View)
      .map((node: { props: { style?: unknown } }) => StyleSheet.flatten(node.props.style as never) ?? {})
      .find((style: { borderTopLeftRadius?: number }) => style.borderTopLeftRadius === sawaaRadius.tile);
    expect(sheet).toBeTruthy();
  });
});
