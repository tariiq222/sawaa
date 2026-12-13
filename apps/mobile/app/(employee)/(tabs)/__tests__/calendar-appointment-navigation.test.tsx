import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

const mockPush = jest.fn();
const mockRefetch = jest.fn();
const mockDayQuery = jest.fn();
jest.mock('expo-router', () => ({ router: { push: (route: string) => mockPush(route) } }));
jest.mock('@/hooks/queries/useEmployeeDayBookings', () => ({
  useEmployeeDayBookings: () => mockDayQuery(),
}));
jest.mock('react-native-calendars', () => ({ Calendar: () => null }));
jest.mock('@/hooks/useA11y', () => ({ useReduceMotion: () => true, useReducedTransparency: () => false, useIncreasedContrast: () => false }));
jest.mock('@/theme/useTheme', () => ({ useTheme: () => ({ theme: require('@/theme/tokens').buildTheme(null, 'light'), scheme: 'light' }) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  const chain = () => { const value: Record<string, unknown> = {}; for (const key of ['delay', 'duration', 'easing']) value[key] = () => value; return value; };
  return { __esModule: true, default: { View }, FadeInDown: chain(), Easing: { out: () => undefined, cubic: undefined }, useSharedValue: (value: number) => ({ value }), useAnimatedStyle: (factory: () => unknown) => factory(), withTiming: (value: unknown) => value, withRepeat: (value: unknown) => value };
});
jest.mock('@/theme/sawaa', () => ({ ...jest.requireActual('@/theme/sawaa'), AquaBackground: ({ children }: { children?: React.ReactNode }) => <>{children}</> }));
jest.mock('@/theme/components/Glass', () => { const { View } = require('react-native'); return { Glass: ({ children }: { children?: React.ReactNode }) => <View>{children}</View> }; });
jest.mock('@/theme/fonts', () => ({ getFontName: () => 'System' }));

import i18n from '@/i18n';
import CalendarScreen from '../calendar';

const readyBooking = { id: 'booking-1', startTime: '10:00', status: 'confirmed', client: { firstName: 'Nora', lastName: 'A' } };
beforeEach(() => {
  jest.clearAllMocks();
  mockDayQuery.mockReturnValue({ data: [readyBooking], hasReadyData: true, isLoading: false, isPartialLoading: false, isError: false, refetch: mockRefetch });
});

it('opens the selected staff appointment from the calendar day', () => {
  const view = render(<CalendarScreen />);
  const appointment = view.getByRole('button', { name: /Nora A 10:00/ });
  expect(appointment.props.accessibilityLabel).toContain(i18n.t('appointments.confirmed'));
  fireEvent.press(appointment);
  expect(mockPush).toHaveBeenCalledWith('/(employee)/appointment/booking-1');
});


it('shows ready bookings with visible progress while another status is pending', () => {
  mockDayQuery.mockReturnValue({ data: [readyBooking], hasReadyData: true, isLoading: false, isPartialLoading: true, isError: false, refetch: mockRefetch });
  const view = render(<CalendarScreen />);
  expect(view.getByText('Nora A')).toBeTruthy();
  expect(view.getByText(i18n.t('common.loading'))).toBeTruthy();
  expect(view.queryByText(i18n.t('common.noResults'))).toBeNull();
});

it('keeps ready bookings visible beside a failed status retry', () => {
  mockDayQuery.mockReturnValue({ data: [readyBooking], hasReadyData: true, isLoading: false, isPartialLoading: false, isError: true, refetch: mockRefetch });
  const view = render(<CalendarScreen />);
  expect(view.getByText('Nora A')).toBeTruthy();
  expect(view.getByText(i18n.t('common.error'))).toBeTruthy();
  expect(view.queryByText(i18n.t('common.noResults'))).toBeNull();
  fireEvent.press(view.getByRole('button', { name: i18n.t('common.retry') }));
  expect(mockRefetch).toHaveBeenCalledTimes(1);
});

it('does not claim an empty day when the ready status is empty and another is pending', () => {
  mockDayQuery.mockReturnValue({ data: [], hasReadyData: true, isLoading: false, isPartialLoading: true, isError: false, refetch: mockRefetch });
  const view = render(<CalendarScreen />);
  expect(view.getByText(i18n.t('common.loading'))).toBeTruthy();
  expect(view.queryByText(i18n.t('common.noResults'))).toBeNull();
});
