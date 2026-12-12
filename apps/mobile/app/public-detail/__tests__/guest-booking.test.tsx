import React from 'react';
jest.mock('@/features/booking/use-appointment-times', () => require('@/test-utils/appointment-times'));
jest.mock('@/services/api', () => ({}));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(), impactAsync: jest.fn(), ImpactFeedbackStyle: { Light: 'light' } }));
import { fireEvent, render } from '@testing-library/react-native';

const mockTherapistsRetry = jest.fn();
let mockTherapistsError = false;
const mockReplace = jest.fn();
const mockPush = jest.fn();
let mockSignedIn = false;
let mockCatalogError = false;
let mockTherapistError = false;
const mockCatalogRetry = jest.fn();
const mockTherapistRetry = jest.fn();
let mockKind = 'service';
let mockId = 'service-1';
let mockClinicId: string | undefined;
let mockServiceId: string | undefined;
let mockSteps: string | undefined;
let mockCategoryKind = 'CLINIC';
let mockBookingMode = 'SERVICES';
let mockPackageExtra: Record<string, unknown> = {};

jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  const chain = { delay: () => chain, duration: () => chain, easing: () => chain };
  return { __esModule: true, default: { View }, FadeInDown: chain, Easing: { out: () => undefined, cubic: undefined } };
});
jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void | (() => void)) => require('react').useEffect(callback, [callback]),
  useRouter: () => ({ push: mockPush, back: jest.fn(), canGoBack: () => false, replace: mockReplace }),
  useLocalSearchParams: () => ({ kind: mockKind, id: mockId, clinicId: mockClinicId, serviceId: mockServiceId, steps: mockSteps }),
}));
jest.mock('@/theme/useTheme', () => ({ useTheme: () => ({ scheme: 'light', theme: require('@/theme/tokens').buildTheme(null, 'light') }) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/hooks/useDir', () => ({ useDir: () => ({ isRTL: false, locale: 'en', textAlign: 'left' }) }));
jest.mock('@/hooks/use-redux', () => ({
  useAppSelector: (selector: (state: unknown) => unknown) => selector({ auth: { token: mockSignedIn ? 'token' : null } }),
}));
jest.mock('@/theme/fonts', () => ({ getFontName: () => 'System' }));
jest.mock('@/services/client/packages', () => ({ getPendingPackagePurchase: jest.fn().mockResolvedValue(null) }));
jest.mock('@/components/ui/Skeleton', () => ({ Skeleton: () => null }));
jest.mock('@/theme/sawaa', () => ({
  ...jest.requireActual('@/theme/sawaa/tokens'),
  AquaBackground: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('@/theme/components/Glass', () => ({ Glass: ({ children, onPress, accessibilityLabel, testID }: { children: React.ReactNode; onPress?: () => void; accessibilityLabel?: string; testID?: string }) => {
  const { Pressable, View } = require('react-native');
  return onPress ? <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel}>{children}</Pressable> : <View testID={testID}>{children}</View>;
} }));
jest.mock('@/theme/sawaa/useSawaaColors', () => ({
  useSawaaColors: () => jest.requireActual('@/theme/sawaa/tokens').getSawaaColors('light'),
}));
jest.mock('@/hooks/queries', () => ({
  usePublicCatalog: () => ({ isError: mockCatalogError, refetch: mockCatalogRetry, data: { categories: [{ id: 'clinic-42', kind: mockCategoryKind, bookingMode: mockBookingMode, nameAr: 'عيادة', nameEn: mockCategoryKind === 'SERVICE_GROUP' ? 'Assessments' : 'Clinic' }], services: [{ id: 'service-1', categoryId: 'clinic-42', nameAr: 'خدمة', nameEn: 'Service', price: 10000, isActive: true, isHidden: mockBookingMode === 'DIRECT' }] }, isLoading: false }),
  useTherapists: () => ({ isError: mockTherapistsError, refetch: mockTherapistsRetry, data: [{ id: 'employee-1', nameAr: 'مختصة', nameEn: 'Specialist', serviceIds: ['service-1'], isBookable: true }], isLoading: false }),
  useTherapist: () => ({ isError: mockTherapistError, refetch: mockTherapistRetry, data: mockTherapistError ? undefined : { id: 'employee-1', nameAr: 'مختصة', nameEn: 'Specialist', serviceIds: ['service-1'], isBookable: true }, isLoading: false }),
  usePackageFamily: () => ({ data: mockKind === 'package' ? { id: mockId, nameAr: 'باقة', nameEn: 'Package', options: [], ...mockPackageExtra } : null, isLoading: false }),
  useGroupSession: () => ({ data: mockKind === 'program' ? { id: mockId, nameAr: 'برنامج', nameEn: 'Program', price: 10000, daysCount: 0, hoursPerDay: 0, isFull: false, spotsLeft: 3 } : null, isLoading: false }),
  useBranding: () => ({ data: { contactPhone: null } }),
}));

import PublicDetailScreen from '../[kind]/[id]';

describe('public appointment discovery', () => {
  beforeEach(() => { mockPush.mockClear(); mockSignedIn = false; mockKind = 'service'; mockId = 'service-1'; mockClinicId = undefined; mockServiceId = undefined; mockSteps = undefined; mockCategoryKind = 'CLINIC'; mockBookingMode = 'SERVICES'; mockPackageExtra = {}; mockTherapistsError = false; mockCatalogError = false; mockTherapistError = false; jest.clearAllMocks(); });

  it('retries an employee read failure', () => {
    mockKind = 'therapist'; mockTherapistError = true;
    const screen = render(<PublicDetailScreen />);
    fireEvent.press(screen.getByText('common.tryAgain'));
    expect(mockTherapistRetry).toHaveBeenCalled();
    expect(screen.queryByText('employeeProfile.noServices')).toBeNull();
  });

  it('retries a catalog failure instead of saying no services or enabling booking from stale data', () => {
    mockKind = 'therapist'; mockCatalogError = true;
    const screen = render(<PublicDetailScreen />);
    fireEvent.press(screen.getByText('common.tryAgain'));
    expect(mockCatalogRetry).toHaveBeenCalled();
    expect(screen.queryByText('employeeProfile.noServices')).toBeNull();
    expect(screen.queryByText('booking.availableTimes')).toBeNull();
  });

  it('lets a guest choose a specialist and enter booking without signing in', () => {
    const screen = render(<PublicDetailScreen />);
    expect(screen.queryByText('guest.signInToBook')).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Specialist' }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/public-booking/[serviceId]',
      params: { serviceId: 'service-1', employeeId: 'employee-1', clinicId: 'clinic-42', steps: '3' },
    });
  });

  it.each([false, true])('carries clinic, service and step into review from a public practitioner profile (signed in %s)', signedIn => {
    mockSignedIn = signedIn;
    mockKind = 'therapist'; mockId = 'employee-1'; mockClinicId = 'clinic-42'; mockServiceId = 'service-1'; mockSteps = '4';
    const screen = render(<PublicDetailScreen />);
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
    expect(screen.getByText('Clinic')).toBeTruthy();
    expect(screen.getByText('Service')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: /booking.online/ }));
    expect(mockPush.mock.calls[0][0].pathname).toBe(signedIn ? '/(client)/booking/confirm' : '/public-booking/confirm');
    expect(mockPush.mock.calls[0][0].params).toMatchObject({ serviceId: 'service-1', employeeId: 'employee-1', clinicId: 'clinic-42', steps: '4' });
  });

  it('shows a direct clinic once without exposing its internal service', () => {
    mockKind = 'therapist'; mockId = 'employee-1'; mockBookingMode = 'DIRECT';
    const screen = render(<PublicDetailScreen />);
    expect(screen.getAllByText('Clinic')).toHaveLength(1);
    expect(screen.queryByText('Service')).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: /booking.online/ }));
    expect(mockPush.mock.calls[0][0].params).toMatchObject({ serviceId: 'service-1', employeeId: 'employee-1', clinicId: 'clinic-42' });
  });

  it('keeps service groups under services and does not send a clinic ID', () => {
    mockKind = 'therapist'; mockId = 'employee-1'; mockCategoryKind = 'SERVICE_GROUP';
    const screen = render(<PublicDetailScreen />);
    expect(screen.getByText('Assessments')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: /booking.online/ }));
    expect(mockPush.mock.calls[0][0].params).not.toHaveProperty('clinicId');
  });

  it('keeps an invalid scoped clinic link empty', () => {
    mockKind = 'therapist'; mockId = 'employee-1'; mockClinicId = 'missing';
    const screen = render(<PublicDetailScreen />);
    expect(screen.queryByRole('radio', { name: 'Service' })).toBeNull();
    expect(screen.getByText('employeeProfile.noServices')).toBeTruthy();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('opens the shared package details step and continues a guest to the public confirm step', () => {
    mockKind = 'package';
    mockId = 'package-1';
    mockPackageExtra = { options: [{ id: 'opt', nameAr: 'خيار', nameEn: 'Option', price: { finalPrice: 36000 } }] };
    const screen = render(<PublicDetailScreen />);
    expect(screen.getByText('packages.details')).toBeTruthy();
    expect(screen.queryByText('guest.signInToBuyPackage')).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'common.continue' }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/public-packages/confirm',
      params: { familyId: 'package-1', optionId: 'opt' },
    });
  });

  it('lets a guest pick between several package options', () => {
    mockKind = 'package';
    mockId = 'package-1';
    mockPackageExtra = { options: [
      { id: 'opt-a', nameAr: 'أ', nameEn: 'Option A', price: { finalPrice: 36000 } },
      { id: 'opt-b', nameAr: 'ب', nameEn: 'Option B', price: { finalPrice: 50000 } },
    ] };
    const screen = render(<PublicDetailScreen />);
    fireEvent.press(screen.getByRole('radio', { name: 'Option B' }));
    fireEvent.press(screen.getByRole('button', { name: 'common.continue' }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/public-packages/confirm',
      params: { familyId: 'package-1', optionId: 'opt-b' },
    });
  });

  it('opens the shared group details step and continues a guest to the public confirm step', () => {
    mockKind = 'program';
    mockId = 'program-1';
    const screen = render(<PublicDetailScreen />);
    expect(screen.getByText('groups.title')).toBeTruthy();
    expect(screen.queryByText('guest.signInToJoinProgram')).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'common.continue' }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/public-groups/confirm', params: { id: 'program-1' } });
  });

  it.each([
    [0, /360/, false],
    [0.15, /414/, true],
  ])('shows package option prices with VAT rate %s', (vatRate, price, showsNote) => {
    mockKind = 'package';
    mockId = 'package-1';
    mockPackageExtra = { vatRate, options: [{ id: 'opt', nameAr: 'خيار', nameEn: 'Option', price: { finalPrice: 36000 } }] };
    const screen = render(<PublicDetailScreen />);
    expect(screen.getByText('Option')).toBeTruthy();
    expect(screen.getByText(price)).toBeTruthy();
    expect(Boolean(screen.queryByText(/packages.vatIncluded/))).toBe(showsNote);
  });
});

it('shows practitioner read failure without claiming a successful empty result', () => {
  mockKind='service';mockId='service-1';mockTherapistsError=true;mockTherapistsRetry.mockClear();
  const screen=render(<PublicDetailScreen />);expect(screen.queryByText('guest.empty')).toBeNull();
  fireEvent.press(screen.getByRole('button',{name:'common.retry'}));expect(mockTherapistsRetry).toHaveBeenCalledTimes(1);
  mockTherapistsError=false;
});
it('returns a direct public detail entry to guest home', () => {
  mockKind='service';mockId='service-1';mockReplace.mockClear();
  const screen=render(<PublicDetailScreen />);fireEvent.press(screen.getByRole('button',{name:'a11y.buttonBack'}));
  expect(mockReplace).toHaveBeenCalledWith('/(guest)/home');
});
