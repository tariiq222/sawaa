import { StyleSheet } from 'react-native';
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { mapBookingRow } from '../../../../../backend/src/modules/bookings/booking-row.mapper';
import { formatTimeOfDay } from '@/lib/session-format';
import { buildDirState } from '@/hooks/useDir';
import type { PortalBookingRow } from '@/services/client/portal';
import { UpNextCard } from '../UpNextCard';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/theme/ThemeProvider', () => ({ useTheme: () => ({ scheme: 'light' }) }));
jest.mock('@/components/features/JoinVideoCallButton', () => ({
  JoinVideoCallButton: (props: { url: string | null; durationMins: number; status: string | null }) => {
    const { Text } = require('react-native');
    return <Text>{`join:${props.url}:${props.durationMins}:${props.status}`}</Text>;
  },
}));

const dir = buildDirState('en');
const booking = {
  id: 'same-appointment', clientId: 'client-1', employeeId: 'employee-1', serviceId: null,
  scheduledAt: new Date('2026-10-09T13:00:00Z'), endsAt: new Date('2026-10-09T14:00:00Z'),
  status: 'CONFIRMED', bookingType: 'INDIVIDUAL', deliveryType: 'IN_PERSON',
  createdAt: new Date('2026-10-01T00:00:00Z'), updatedAt: new Date('2026-10-01T00:00:00Z'),
} as Parameters<typeof mapBookingRow>[0];
const relations = { clientsById: new Map(), employeesById: new Map(), servicesById: new Map(), paymentsByBookingId: new Map() };

it('uses the real home serializer and the detail formatter to show the same 4pm appointment', () => {
  const homeRow = JSON.parse(JSON.stringify(mapBookingRow(booking, relations))) as PortalBookingRow;
  const screen = render(<UpNextCard loading={false} booking={homeRow} dir={dir} f600="System" f700="System" />);
  expect(formatTimeOfDay(booking.scheduledAt.toISOString(), false)).toBe('4:00 PM');
  expect(screen.getAllByText(/4:00 PM/)).toHaveLength(1);
  expect(screen.getByText(/4:00 PM – 5:00 PM/)).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: /home.appointmentDetails/ }));
  expect(mockPush).toHaveBeenCalledWith('/(client)/appointment/same-appointment');
});

it('reads legacy Riyadh wall time without interpreting it as UTC', () => {
  const homeRow = JSON.parse(JSON.stringify(mapBookingRow(booking, relations))) as PortalBookingRow;
  delete homeRow.scheduledAt;
  const screen = render(<UpNextCard loading={false} booking={homeRow} dir={dir} f600="System" f700="System" />);
  expect(screen.getAllByText(/4:00 PM/)).toHaveLength(1);
});


it('shows the Gregorian day and Riyadh time in Arabic', () => {
  const homeRow = JSON.parse(JSON.stringify(mapBookingRow(booking, relations))) as PortalBookingRow;
  const screen = render(<UpNextCard loading={false} booking={homeRow} dir={buildDirState('ar')} f600="System" f700="System" />);
  expect(screen.getAllByText(/٤:٠٠ م/)).toHaveLength(1);
  expect(screen.getByText(/٩ أكتوبر/)).toBeTruthy();
});

const liveRow = (overrides: Partial<PortalBookingRow> = {}) => ({
  ...(JSON.parse(JSON.stringify(mapBookingRow(booking, relations))) as PortalBookingRow),
  type: 'in_person', deliveryType: 'online', zoomJoinUrl: 'https://zoom.example/j/1', zoomMeetingStatus: 'CREATED', ...overrides,
} as PortalBookingRow);
const duringSession = Date.parse('2026-10-09T13:20:00Z');

it('shows the live label, pill and join button while the session is in progress', () => {
  const screen = render(<UpNextCard loading={false} booking={liveRow()} now={duringSession} dir={dir} f600="System" f700="System" />);
  expect(screen.getByText('home.liveLabel')).toBeTruthy();
  expect(screen.getByText('home.liveNow')).toBeTruthy();
  expect(screen.getByText(/4:00 PM – 5:00 PM/)).toBeTruthy();
  expect(screen.getByText('join:https://zoom.example/j/1:60:CREATED')).toBeTruthy();
  expect(screen.queryByText('home.upcomingAppointment')).toBeNull();
});

it('does not render a join button for an in-person live session', () => {
  const screen = render(<UpNextCard loading={false} booking={liveRow({ deliveryType: 'in_person' })} now={duringSession} dir={dir} f600="System" f700="System" />);
  expect(screen.getByText('home.liveNow')).toBeTruthy();
  expect(screen.queryByText(/^join:/)).toBeNull();
});

it('shows the status pill and no join button before the session starts', () => {
  const screen = render(<UpNextCard loading={false} booking={liveRow({ status: 'pending' })} now={Date.parse('2026-10-09T10:00:00Z')} dir={dir} f600="System" f700="System" />);
  expect(screen.getByText('home.upcomingAppointment')).toBeTruthy();
  expect(screen.getByText('appointments.pending')).toBeTruthy();
  expect(screen.queryByText(/^join:/)).toBeNull();
});

describe('without an upcoming appointment', () => {
  it('keeps the feature tile with a plain line and no button', () => {
    const screen = render(<UpNextCard loading={false} booking={null} dir={dir} f600="System" f700="System" />);
    expect(screen.getByTestId('up-next-empty')).toBeTruthy();
    expect(screen.getByText('home.upcomingAppointment')).toBeTruthy();
    expect(screen.getByText('home.noUpcoming')).toBeTruthy();
    expect(screen.getByText('home.noUpcomingHint')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByText('home.appointmentDetails')).toBeNull();
  });

  it('shows a spinner tile while the home data loads', () => {
    const screen = render(<UpNextCard loading booking={null} dir={dir} f600="System" f700="System" />);
    expect(screen.getByTestId('up-next-loading')).toBeTruthy();
    expect(screen.queryByText('home.noUpcoming')).toBeNull();
  });

  it('explains a failed load and retries from the tile', () => {
    const onRetry = jest.fn();
    const screen = render(<UpNextCard loading={false} error onRetry={onRetry} booking={null} dir={dir} f600="System" f700="System" />);
    expect(screen.getByText('home.sectionLoadError')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'common.retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('keeps the cached appointment and adds an error row with retry under it', () => {
    const onRetry = jest.fn();
    const homeRow = JSON.parse(JSON.stringify(mapBookingRow(booking, relations))) as PortalBookingRow;
    const screen = render(<UpNextCard loading={false} error onRetry={onRetry} booking={homeRow} dir={dir} f600="System" f700="System" />);
    expect(screen.getByTestId('up-next-feature')).toBeTruthy();
    expect(screen.queryByTestId('up-next-error')).toBeNull();
    expect(screen.getByTestId('up-next-error-row')).toBeTruthy();
    expect(screen.getByText('home.sectionLoadError')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'common.retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('keeps the no-appointment tile and adds the error row when cached data has no upcoming booking', () => {
    const screen = render(<UpNextCard loading={false} error hasData booking={null} dir={dir} f600="System" f700="System" />);
    expect(screen.getByTestId('up-next-empty')).toBeTruthy();
    expect(screen.queryByTestId('up-next-error')).toBeNull();
    expect(screen.getByTestId('up-next-error-row')).toBeTruthy();
  });
});

it('distinguishes waiting, confirmed and cancelled states without losing their labels', () => {
  const card = (status: string) => (
    <UpNextCard loading={false} booking={liveRow({ status })} now={0} dir={dir} f600="System" f700="System" />
  );
  const screen = render(card('pending'));
  const fill = () => StyleSheet.flatten(screen.getByTestId('appointment-status').props.style).backgroundColor;
  const pending = fill();
  screen.rerender(card('confirmed'));
  const confirmed = fill();
  expect(screen.getByText('appointments.confirmed')).toBeTruthy();
  screen.rerender(card('cancelled'));
  expect(screen.getByText('appointments.cancelledStatus')).toBeTruthy();
  expect(new Set([pending, confirmed, fill()]).size).toBe(3);
  screen.rerender(card('no_show'));
  expect(screen.getByText('appointments.noShow')).toBeTruthy();
  expect(fill()).not.toBe(confirmed);
});

it('keeps the cached card but disables repeated retry while refreshing', () => {
  const retry = jest.fn();
  const screen = render(<UpNextCard loading={false} booking={liveRow()} error retrying onRetry={retry} dir={dir} f600="System" f700="System" />);
  const button = screen.getByRole('button', { name: 'common.retry' });
  expect(button).toBeDisabled();
  fireEvent.press(button);
  expect(retry).not.toHaveBeenCalled();
});

it('keeps pending visible during the time window without inviting the client to join', () => {
  const screen = render(<UpNextCard loading={false} booking={liveRow({ status: 'pending' })}
    now={duringSession} dir={dir} f600="System" f700="System" />);
  expect(screen.getByText('appointments.pending')).toBeTruthy();
  expect(screen.queryByText('home.liveNow')).toBeNull();
  expect(screen.queryByText(/^join:/)).toBeNull();
});

it('labels a deposit-paid booking as such instead of plain confirmed', () => {
  // Regression: the inline ternary read `status === 'confirmed' || status ===
  // 'deposit_paid' ? 'appointments.confirmed'`, so a booking with only the
  // deposit paid showed the same pill as a fully confirmed one.
  const screen = render(<UpNextCard loading={false} booking={liveRow({ status: 'deposit_paid' })} now={Date.parse('2026-10-09T10:00:00Z')} dir={dir} f600="System" f700="System" />);
  expect(screen.getByText('appointments.depositPaid')).toBeTruthy();
  expect(screen.queryByText('appointments.confirmed')).toBeNull();
});

it('labels a confirmed booking as confirmed', () => {
  const screen = render(<UpNextCard loading={false} booking={liveRow({ status: 'confirmed' })} now={Date.parse('2026-10-09T10:00:00Z')} dir={dir} f600="System" f700="System" />);
  expect(screen.getByText('appointments.confirmed')).toBeTruthy();
});
