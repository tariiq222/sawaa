import React from 'react';
jest.mock('@/features/booking/use-appointment-times', () => require('@/test-utils/appointment-times'));
jest.mock('@/services/api', () => ({}));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn() }));
import { fireEvent, render } from '@testing-library/react-native';

const mockPush = jest.fn();
let mockRouteParams: Record<string, string> = { id: 'dr-example' };
let mockDirectClinic = false;
let mockEmployeeError = false;
let mockCatalogError = false;
const mockEmployeeRetry = jest.fn();
const mockCatalogRetry = jest.fn();
let mockServiceGroup = false;
const mockEmployee: { publicBioEn: string | null; [key: string]: unknown } = {
  id: 'employee-uuid', slug: 'dr-example', nameAr: 'سارة', nameEn: 'Sara',
  title: null, specialty: 'Family counseling', specialtyAr: 'إرشاد أسري',
  publicBioAr: null, publicBioEn: null, publicImageUrl: null, gender: null,
  employmentType: 'FULL_TIME', serviceIds: ['service-a', 'service-b'],
  isBookable: true, ratingAverage: null, ratingCount: 0,
  minServicePrice: null, isAvailableToday: false,
};
const mockCatalog = {
  departments: [], categories: [{ id: 'clinic-1', kind: 'CLINIC', bookingMode: 'SERVICES', nameAr: 'عيادة الأسرة', nameEn: 'Family clinic' }], services: [
    { id: 'service-a', categoryId: 'clinic-1', nameAr: 'جلسة فردية', nameEn: 'Individual session', price: 10000, currency: 'SAR' },
    { id: 'service-b', categoryId: 'clinic-1', nameAr: 'جلسة أسرية', nameEn: 'Family session', price: 20000, currency: 'SAR' },
  ],
};

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockRouteParams,
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
}));
jest.mock('@/theme/useTheme', () => ({ useTheme: () => ({ scheme: 'light', theme: require('@/theme/tokens').buildTheme(null, 'light') }) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native') as typeof import('react-native');
  const chain = { delay: () => chain, duration: () => chain, easing: () => chain };
  return { __esModule: true, default: { View }, FadeInDown: chain, Easing: { out: () => undefined, cubic: undefined } };
});
jest.mock('expo-linear-gradient', () => {
  const { View } = require('react-native') as typeof import('react-native');
  return { LinearGradient: View };
});
jest.mock('@/hooks/useDir', () => ({ useDir: () => ({ locale: 'en', isRTL: false, row: 'row', textAlign: 'left' }) }));
jest.mock('@/hooks/queries', () => ({
  useTherapist: () => ({ isError: mockEmployeeError, refetch: mockEmployeeRetry, data: mockDirectClinic ? { ...mockEmployee, serviceIds: ['direct-service'] } : mockEmployee, isLoading: false }),
  usePublicCatalog: () => ({ isError: mockCatalogError, refetch: mockCatalogRetry, data: mockDirectClinic ? {
    departments: [],
    categories: [{ id: 'direct-clinic', kind: 'CLINIC', bookingMode: 'DIRECT', nameAr: 'عيادة الأسرة', nameEn: 'Family clinic', isActive: true }],
    services: [{ id: 'direct-service', categoryId: 'direct-clinic', nameAr: 'خدمة داخلية', nameEn: 'Internal service', price: 0, currency: 'SAR', isHidden: true, isActive: true }],
  } : mockServiceGroup ? { ...mockCatalog, categories: [{ ...mockCatalog.categories[0], kind: 'SERVICE_GROUP', nameEn: 'Assessments' }] } : mockCatalog, isLoading: false }),
}));
jest.mock('@/services/client/catalog', () => ({ publicCatalogService: { getCatalog: jest.fn() } }));
jest.mock('@/theme/fonts', () => ({ getFontName: () => 'System' }));
jest.mock('@/theme/sawaa', () => {
  const { View } = require('react-native') as typeof import('react-native');
  return {
    ...jest.requireActual('@/theme/sawaa/tokens'),
    AquaBackground: ({ children }: { children: React.ReactNode }) => <View>{children}</View>,
  };
});
jest.mock('@/theme/sawaa/useSawaaColors', () => ({
  useSawaaColors: () => jest.requireActual('@/theme/sawaa/tokens').getSawaaColors('light'),
}));
jest.mock('@/theme/components/Glass', () => ({
  Glass: ({ children, onPress, testID, accessibilityRole, accessibilityState }: { children: React.ReactNode; onPress?: () => void; testID?: string; accessibilityRole?: 'radio'; accessibilityState?: { selected?: boolean } }) => {
    const { Pressable } = require('react-native') as typeof import('react-native');
    return <Pressable onPress={onPress} testID={testID} accessibilityRole={accessibilityRole} accessibilityState={accessibilityState}>{children}</Pressable>;
  },
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

import EmployeeProfileScreen from '../[id]';

describe('EmployeeProfileScreen', () => {
  beforeEach(() => { mockEmployee.languages = undefined; mockEmployee.experience = undefined; mockEmployee.publicBioEn = null; mockPush.mockClear(); mockRouteParams = { id: 'dr-example' }; mockDirectClinic = false; mockServiceGroup = false; mockEmployeeError = false; mockCatalogError = false; jest.clearAllMocks(); });

  it('shows saved spoken languages and experience in the inline biography', () => {
    mockEmployee.publicBioEn = 'Biography';
    mockEmployee.languages = ['العربية', 'English'];
    mockEmployee.experience = 8;
    const screen = render(<EmployeeProfileScreen />);
    fireEvent.press(screen.getByText('employeeProfile.about'));
    expect(screen.getByText('employeeProfile.languagesLabel')).toBeTruthy();
    expect(screen.getByText(/العربية.*English/)).toBeTruthy();
    expect(screen.getByText('employeeProfile.experienceLabel')).toBeTruthy();
    expect(screen.getByText('employeeProfile.experienceYears')).toBeTruthy();
  });

  it('retries employee errors and hides a stale profile booking action', () => {
    mockEmployeeError = true;
    const screen = render(<EmployeeProfileScreen />);
    fireEvent.press(screen.getByText('common.tryAgain'));
    expect(mockEmployeeRetry).toHaveBeenCalled();
    expect(screen.queryByText('employeeProfile.bookAppointment')).toBeNull();
  });

  it('retries catalog errors while keeping missing clinic scope closed', () => {
    mockCatalogError = true;
    mockRouteParams = { id: 'dr-example', clinicId: 'missing' };
    const screen = render(<EmployeeProfileScreen />);
    fireEvent.press(screen.getByText('common.tryAgain'));
    expect(mockCatalogRetry).toHaveBeenCalled();
    expect(screen.queryByText('Individual session')).toBeNull();
    expect(screen.queryByText('booking.availableTimes')).toBeNull();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('does not show invented profile claims or imply that an unknown price is free', () => {
    const screen = render(<EmployeeProfileScreen />);
    expect(screen.queryByText('4.9')).toBeNull();
    expect(screen.queryByText(/412 reviews|980|98%|Noura|General Anxiety|0 ﷼/)).toBeNull();
    expect(screen.getByText('Sara')).toBeTruthy();
  });


  it('shows choices within their clinic, then keeps the chosen service and canonical employee on review', () => {
    const screen = render(<EmployeeProfileScreen />);
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
    expect(screen.getByText('Family clinic')).toBeTruthy();
    expect(screen.queryByText('booking.availableTimes')).toBeNull();
    fireEvent.press(screen.getByText('Family session'));
    expect(screen.queryByText('Individual session')).toBeNull();
    expect(mockPush).not.toHaveBeenCalled();
    fireEvent.press(screen.getByRole('button', { name: /booking.online/ }));
    expect(mockPush.mock.calls[0][0].pathname).toBe('/(client)/booking/confirm');
    expect(mockPush.mock.calls[0][0].params).toMatchObject({ serviceId: 'service-b', employeeId: 'employee-uuid', clinicId: 'clinic-1' });
  });

  it('keeps service groups distinct from clinics', () => {
    mockServiceGroup = true;
    const screen = render(<EmployeeProfileScreen />);
    expect(screen.getByText('Assessments')).toBeTruthy();
    fireEvent.press(screen.getByText('Family session'));
    fireEvent.press(screen.getByRole('button', { name: /booking.online/ }));
    expect(mockPush.mock.calls[0][0].params).not.toHaveProperty('clinicId');
  });

  it('does not broaden an invalid clinic link', () => {
    mockRouteParams = { id: 'dr-example', clinicId: 'missing' };
    const screen = render(<EmployeeProfileScreen />);
    expect(screen.queryByText('Family session')).toBeNull();
    expect(screen.getByText('employeeProfile.noServices')).toBeTruthy();
    expect(screen.queryByText('booking.availableTimes')).toBeNull();
  });

  it('retains a scoped link, reveals bio inline, and forwards step metadata', () => {
    mockEmployee.publicBioEn = 'Works with families.';
    mockRouteParams = { id: 'dr-example', clinicId: 'clinic-1', serviceId: 'service-b', steps: '4' };
    const screen = render(<EmployeeProfileScreen />);
    expect(screen.getByText('Family session')).toBeTruthy();
    expect(screen.queryByText('Individual session')).toBeNull();
    fireEvent.press(screen.getByText('employeeProfile.about'));
    expect(screen.getByText('Works with families.')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: /booking.online/ }));
    expect(mockPush.mock.calls[0][0].params).toMatchObject({ clinicId: 'clinic-1', serviceId: 'service-b', steps: '4' });
  });

  it('shows a DIRECT clinic once and carries its internal service without displaying it', () => {
    mockDirectClinic = true;
    const screen = render(<EmployeeProfileScreen />);
    expect(screen.getAllByText('Family clinic')).toHaveLength(1);
    expect(screen.queryByText('Internal service')).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: /booking.online/ }));
    expect(mockPush.mock.calls[0][0].params).toMatchObject({ clinicId: 'direct-clinic', serviceId: 'direct-service', employeeId: 'employee-uuid' });
  });
});
