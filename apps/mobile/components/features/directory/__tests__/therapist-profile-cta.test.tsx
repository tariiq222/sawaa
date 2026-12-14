import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

jest.mock('@/theme/useTheme', () => ({ useTheme: () => ({ scheme: 'light', theme: { colors: new Proxy({}, { get: () => '#000000' }) } }) }));
jest.mock('@/hooks/useDir', () => ({
  useDir: () => ({ locale: 'ar', isRTL: true, row: 'row-reverse', textAlign: 'right', alignStart: 'flex-end', writingDirection: 'rtl' }),
}));
jest.mock('@/theme/fonts', () => ({ getFontName: () => 'System' }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: require('react-native').View }));
jest.mock('@/theme/components/Glass', () => ({
  Glass: ({ children, onPress, accessibilityLabel, testID }: React.PropsWithChildren<{ onPress?: () => void; accessibilityLabel?: string; testID?: string }>) => {
    const { Pressable, View } = require('react-native');
    return onPress
      ? <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} testID={testID}>{children}</Pressable>
      : <View>{children}</View>;
  },
}));

import type { PublicCatalogRaw, PublicService } from '@/services/client/catalog';
import type { PublicEmployeeItem } from '@/services/client/employees';
import { TherapistProfileView } from '../TherapistProfileView';

const service = (id: string): PublicService => ({
  id, categoryId: null, nameAr: `خدمة ${id}`, nameEn: `Service ${id}`, price: 10000, currency: 'SAR', imageUrl: null,
});

const catalog = (ids: string[]): PublicCatalogRaw => ({ departments: [], categories: [], services: ids.map(service) });

const employee = (serviceIds: string[]): PublicEmployeeItem => ({
  id: 'employee-1', slug: 'sara', nameAr: 'سارة', nameEn: 'Sara', title: null, specialty: null,
  specialtyAr: null, publicBioAr: 'نبذة', publicBioEn: 'Bio', publicImageUrl: null, gender: null, employmentType: 'FULL_TIME',
  serviceIds, isBookable: true, minServicePrice: 10000, isAvailableToday: false,
});

jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  const chain = { delay: () => chain, duration: () => chain, easing: () => chain };
  return { __esModule: true, default: { View }, FadeInDown: chain, Easing: { out: () => undefined, cubic: undefined } };
});
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('@/features/booking/use-appointment-times', () => require('@/test-utils/appointment-times'));
jest.mock('@/services/api', () => ({}));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn() }));

const base = {
  signedIn: false, employee: employee(['a']), loading: false, catalog: catalog(['a']),
  catalogLoading: false, onBack: jest.fn(),
};
beforeEach(() => mockPush.mockClear());

it('switches services inline and never carries the old quote into the new selection', () => {
  const props = { ...base, employee: employee(['a', 'b']), catalog: catalog(['a', 'b']) };
  const view = render(<TherapistProfileView {...props} />);
  expect(view.queryAllByRole('tab')).toHaveLength(0);
  expect(view.queryByText('booking.availableTimes')).toBeNull();
  fireEvent.press(view.getByTestId('employee-service-b'));
  expect(view.getByText('booking.availableTimes')).toBeTruthy();
  fireEvent.press(view.getByRole('button', { name: 'booking.changeService' }));
  expect(view.queryByText('booking.availableTimes')).toBeNull();
  fireEvent.press(view.getByTestId('employee-service-a'));
  expect(mockPush).not.toHaveBeenCalled();
  fireEvent.press(view.getByRole('button', { name: /booking.online/ }));
  expect(mockPush.mock.calls[0][0].params).toMatchObject({ serviceId: 'a', employeeId: 'employee-1' });
});

it('keeps the single option visible when the biography is expanded', () => {
  const view = render(<TherapistProfileView {...base} />);
  expect(view.queryByText('نبذة')).toBeNull();
  fireEvent.press(view.getByText('employeeProfile.about'));
  expect(view.getByText('نبذة')).toBeTruthy();
  expect(view.getByText('booking.availableTimes')).toBeTruthy();
  expect(mockPush).not.toHaveBeenCalled();
});

it.each(['employee', 'catalog'])('blocks stale %s content from booking and retries the failed query', kind => {
  const retry = jest.fn();
  const view = render(<TherapistProfileView {...base} catalogError={kind === 'catalog'} employeeError={kind === 'employee'}
    onRetryCatalog={retry} onRetryEmployee={retry} />);
  expect(view.queryByText('employeeProfile.noServices')).toBeNull();
  expect(view.queryByText('booking.availableTimes')).toBeNull();
  fireEvent.press(view.getByRole('button', { name: 'common.tryAgain' }));
  expect(retry).toHaveBeenCalledTimes(1);
  expect(mockPush).not.toHaveBeenCalled();
});

it.each([undefined, 'invalid-clinic'])('keeps an empty or invalid scope unbookable (%s)', clinicId => {
  const view = render(<TherapistProfileView {...base} catalog={catalog(clinicId ? ['a'] : [])} clinicId={clinicId} />);
  expect(view.getByText('employeeProfile.noServices')).toBeTruthy();
  expect(view.queryByText('booking.availableTimes')).toBeNull();
});

it('never offers a time for a practitioner who is no longer bookable', () => {
  const view = render(<TherapistProfileView {...base} employee={{ ...base.employee, isBookable: false }} />);
  expect(view.queryByText('booking.availableTimes')).toBeNull();
  expect(view.getByText('employeeProfile.unavailable')).toBeTruthy();
});

it('shows the full practitioner photo on expansion and keeps the bio on image failure', () => {
  const view = render(<TherapistProfileView {...base} employee={{ ...base.employee, publicImageUrl: 'https://example.test/portrait.png' }} />);
  fireEvent.press(view.getByText('employeeProfile.about'));
  const photo = view.getByTestId('profile-full-photo');
  expect(photo.props.source.uri).toBe('https://example.test/portrait.png');
  expect(photo.props.resizeMode).toBe('contain');
  fireEvent(photo, 'error');
  expect(view.queryByTestId('profile-full-photo')).toBeNull();
  expect(view.getByText('نبذة')).toBeTruthy();
  expect(view.getByText('booking.availableTimes')).toBeTruthy();
});
