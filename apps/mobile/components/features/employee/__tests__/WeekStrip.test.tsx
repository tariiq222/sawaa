import React from 'react';
import { fireEvent, render, within } from '@testing-library/react-native';
import { WeekStrip } from '../WeekStrip';

jest.mock('@/theme/useTheme', () => ({ useTheme: () => ({ scheme: 'light' }) }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

it('keeps seven dates in order and balances a short row without shrinking touch targets', () => {
  const onSelect = jest.fn();
  const view = render(<WeekStrip selectedKey="2026-12-12" onSelect={onSelect} onShiftWeek={jest.fn()} />);
  const resize = (width: number) => fireEvent(view.getByTestId('week-days'), 'layout', { nativeEvent: { layout: { width } } });
  resize(315);
  const days = () => view.getAllByRole('button').slice(2);
  expect(days()).toHaveLength(7);
  const rowLengths = () => view.getAllByTestId('week-row').map((row) => within(row).getAllByRole('button').length);
  expect(rowLengths()).toEqual([4, 3]);
  expect(days()[0]).toHaveStyle({ minWidth: 44 });
  fireEvent.press(days()[6]);
  expect(onSelect).toHaveBeenCalledWith('2026-12-12');
  resize(560);
  expect(rowLengths()).toEqual([7]);
});
