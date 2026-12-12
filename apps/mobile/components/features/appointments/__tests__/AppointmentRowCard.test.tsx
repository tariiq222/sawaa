import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

import { buildDirState, DirContext } from '@/hooks/useDir';
import type { ClientBookingRow } from '@/services/client/bookings';
import { AppointmentRowCard } from '../AppointmentRowCard';

jest.mock('@/theme/useTheme', () => ({ useTheme: () => ({ theme: require('@/theme/tokens').buildTheme(), scheme: 'light', isRTL: false, language: 'en' }) }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string, options?: { name?: string }) => (options?.name ? `${key}: ${options.name}` : key) }) }));
jest.mock('@/theme/fonts', () => ({ getFontName: () => 'System' }));

const booking: ClientBookingRow = {
  id: 'a1', invoiceId: null, scheduledAt: '2026-10-01T10:00:00+03:00', durationMins: 60,
  status: 'confirmed', employeeId: 'e1', employee: { id: 'e1', nameEn: 'Nora', nameAr: 'نورة', avatarUrl: null },
  branchId: 'b1', serviceId: 's1', serviceName: 'Family counseling', zoomJoinUrl: null, zoomStartUrl: null, zoomMeetingStatus: null,
};

function show(featured: boolean, onPress = jest.fn()) {
  const view = render(
    <DirContext.Provider value={buildDirState('en')}>
      <AppointmentRowCard booking={booking} onPress={onPress} showJoin={false} featured={featured} />
    </DirContext.Provider>,
  );
  return { view, onPress };
}

describe('AppointmentRowCard', () => {
  it('renders the next appointment as the feature tile and keeps it pressable', () => {
    const { view, onPress } = show(true);
    expect(view.getByTestId('appointment-feature-tile')).toBeTruthy();
    expect(view.getByText('Family counseling')).toBeTruthy();
    expect(view.getByText('appointments.with: Nora')).toBeTruthy();
    fireEvent.press(view.getByTestId('appt-a1'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('renders other appointments as plain tiles', () => {
    const { view } = show(false);
    expect(view.queryByTestId('appointment-feature-tile')).toBeNull();
    expect(view.getByText('Family counseling')).toBeTruthy();
  });
});
