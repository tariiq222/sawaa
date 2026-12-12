import React from 'react';
jest.mock('@/features/booking/use-appointment-times', () => require('@/test-utils/appointment-times'));
jest.mock('@/services/api', () => ({}));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn() }));
import { act, fireEvent, render } from '@testing-library/react-native';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
let mockParams: Record<string, string> = { id: 'clinic-1' };
let mockAuthToken: string | null = 'client-token';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: mockBack }),
  useLocalSearchParams: () => mockParams,
}));

const mockClinics = { data: undefined as unknown, isLoading: false, isError: false, refetch: jest.fn() };
const mockCatalog = { data: undefined as unknown, isLoading: false, isError: false, refetch: jest.fn() };
const mockTherapists = { data: undefined as unknown, isLoading: false, isError: false, refetch: jest.fn() };
jest.mock('@/hooks/queries', () => ({ useClinics: () => mockClinics, usePublicCatalog: () => mockCatalog, useTherapists: () => mockTherapists }));
jest.mock('@/hooks/use-redux', () => ({ useAppSelector: (selector: (state: unknown) => unknown) => selector({ auth: { token: mockAuthToken } }) }));

jest.mock('@/hooks/useA11y', () => ({
  useReduceMotion: () => true,
  useReducedTransparency: () => false,
  useIncreasedContrast: () => false,
}));

jest.mock('@/theme/useTheme', () => ({
  useTheme: () => ({ theme: require('@/theme/tokens').buildTheme(null, 'light'), scheme: 'light' }),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  const chain = () => {
    const builder: Record<string, unknown> = {};
    for (const method of ['delay', 'duration', 'easing']) builder[method] = () => builder;
    return builder;
  };
  return {
    __esModule: true,
    default: { View },
    FadeInDown: chain(),
    Easing: { out: () => undefined, cubic: undefined },
    useSharedValue: (value: number) => ({ value }),
    useAnimatedStyle: (factory: () => unknown) => factory(),
    withTiming: (value: unknown) => value,
    withRepeat: (value: unknown) => value,
  };
});

jest.mock('expo-linear-gradient', () => ({
  LinearGradient: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}));

jest.mock('lucide-react-native', () => ({
  ArrowRightLeft: () => null, Building2: () => null, Video: () => null, ChevronDown: () => null,
  CalendarPlus: () => null,
  Check: () => null,
  ChevronLeft: () => null,
  ChevronRight: () => null,
  Star: () => null,
  User: () => null,
}));

import i18n from '@/i18n';
import { DirContext, buildDirState } from '@/hooks/useDir';
import ClinicDetailScreen from '../../public-clinic/[id]';

const clinic = {
  id: 'clinic-1',
  nameAr: 'عيادة القلق',
  nameEn: 'Anxiety Clinic',
  therapistCount: 4,
  serviceCount: 3,
  serviceIds: ['s1', 's2', 's3'],
  bookingMode: 'SERVICES',
  directServiceId: null,
};

async function renderIn(language: 'ar' | 'en') {
  await act(async () => {
    await i18n.changeLanguage(language);
  });
  return render(
    <DirContext.Provider value={buildDirState(language)}>
      <ClinicDetailScreen />
    </DirContext.Provider>,
  );
}

describe('clinic detail renders catalog data, not placeholders', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockAuthToken = 'client-token';
    mockParams = { id: 'clinic-1' };
    mockClinics.data = [clinic];
    mockClinics.isLoading = false;
    mockClinics.isError = false;
    mockClinics.refetch = jest.fn();
    mockCatalog.data = {
      departments: [],
      categories: [{ id: 'clinic-1', nameAr: 'عيادة القلق', nameEn: 'Anxiety Clinic', bookingMode: 'SERVICES', kind: 'CLINIC' }],
      services: [
        { id: 's1', categoryId: 'clinic-1', nameAr: 'جلسة إرشاد', nameEn: 'Counseling session', descriptionAr: 'جلسة لمناقشة احتياجك', descriptionEn: 'Talk about your needs', price: 200, currency: 'SAR', imageUrl: null },
        { id: 's2', categoryId: 'clinic-1', nameAr: 'خدمة أخرى', nameEn: 'Other service', descriptionEn: 'Other service', price: 150, currency: 'SAR', imageUrl: null },
        { id: 'outside', categoryId: 'another-clinic', nameAr: 'خدمة خارجية', nameEn: 'Outside service', price: 150, currency: 'SAR', imageUrl: null },
      ],
    };
    mockCatalog.isLoading = false;
    mockCatalog.isError = false;
    mockCatalog.refetch = jest.fn();
    mockTherapists.data = [{ id: 'employee-1', slug: 'sara', nameAr: 'سارة', nameEn: 'Sara', serviceIds: ['s1'], isBookable: true }];
    mockTherapists.isLoading = false;
    mockTherapists.isError = false;
    mockTherapists.refetch = jest.fn();
  });

  it('renders the real clinic name and bookable counts', async () => {
    const view = await renderIn('ar');
    const t = i18n.getFixedT('ar');

    expect(view.getByText('عيادة القلق')).toBeTruthy();
    expect(view.getByText(t('clinics.therapistsCount', { count: 4 }))).toBeTruthy();
    expect(view.getByText(t('clinics.servicesCount', { count: 3 }))).toBeTruthy();
  });

  it('renders the English name for the English locale', async () => {
    const view = await renderIn('en');
    expect(view.getByText('Anxiety Clinic')).toBeTruthy();
  });

  it('never renders the fabricated clinic identity, rating, distance or stats', async () => {
    const view = await renderIn('ar');
    for (const fabricated of [
      'عيادة سواء النفسية',
      'Sawaa Wellness Clinic',
      '4.7',
      '(٢٨٤)',
      'الرياض · حي العليا · ٢.٤ كم',
      '٢٤/٧',
      'عن العيادة',
      'التخصصات',
    ]) {
      expect(view.queryByText(fabricated)).toBeNull();
    }
  });

  it('shows the retryable error when the clinic directory fails to load', async () => {
    mockClinics.data = undefined;
    mockClinics.isError = true;
    const view = await renderIn('ar');
    const t = i18n.getFixedT('ar');

    expect(view.getByText(t('common.error'))).toBeTruthy();
    expect(view.getByText(t('common.retry'))).toBeTruthy();
  });

  it('explains an unknown clinic id instead of inventing one', async () => {
    mockParams = { id: 'missing-clinic' };
    const view = await renderIn('ar');
    const t = i18n.getFixedT('ar');

    expect(view.getByText(t('clinics.notFound'))).toBeTruthy();
    expect(view.queryByText('عيادة القلق')).toBeNull();
  });

  it('retries the directory from the error state, and offers the list when the id is unknown', async () => {
    mockClinics.data = undefined;
    mockClinics.isError = true;
    const errorView = await renderIn('ar');
    fireEvent.press(errorView.getByText(i18n.getFixedT('ar')('common.retry')));
    expect(mockClinics.refetch).toHaveBeenCalledTimes(1);

    mockClinics.isError = false;
    mockClinics.data = [];
    const missingView = await renderIn('ar');
    fireEvent.press(missingView.getByText(i18n.getFixedT('ar')('clinics.title')));
    expect(mockReplace).toHaveBeenCalledWith('/(client)/clinics');
  });


  const time = /1:00 PM/i;
  function direct() {
    mockClinics.data = [{ ...clinic, bookingMode: 'DIRECT', directServiceId: 'hidden', serviceIds: ['hidden'], serviceCount: 0 }];
    mockCatalog.data = {
      categories: [{ id: clinic.id, bookingMode: 'DIRECT', kind: 'CLINIC', nameEn: 'Anxiety Clinic' }],
      services: [
        { id: 'wrong', categoryId: clinic.id, nameEn: 'Not bookable' },
        { id: 'hidden', categoryId: clinic.id, isHidden: true, nameEn: 'Internal', descriptionEn: 'Private description' },
      ],
    };
    mockTherapists.data = [{ id: 'p', nameEn: 'Sara', serviceIds: ['hidden'], isBookable: true, publicBioEn: 'Biography' }];
  }

  it.each([true, false])('direct clinic shows the sole practitioner and opens review with one tap (client %s)', async signedIn => {
    direct();
    if (!signedIn) mockAuthToken = null;
    const view = await renderIn('en');
    expect(view.queryAllByRole('tab')).toHaveLength(0);
    expect(view.getByText('Sara')).toBeTruthy();
    expect(view.queryByText(/Internal|Private description|Not bookable/)).toBeNull();
    expect(mockPush).not.toHaveBeenCalled();
    fireEvent.press(view.getByRole('button', { name: time }));
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith({
      pathname: signedIn ? '/(client)/booking/confirm' : '/public-booking/confirm',
      params: { clinicId: 'clinic-1', serviceId: 'hidden', employeeId: 'p', branchId: 'branch-1',
        deliveryType: 'online', durationOptionId: 'online-45', scheduledAt: '2026-12-13T10:00:00Z',
        chargedPrice: '31000', currency: 'SAR' },
    });
  });

  it('opens and closes saved details inline while keeping the time choices', async () => {
    direct();
    const view = await renderIn('en');
    const more = i18n.getFixedT('en')('employeeProfile.about');
    expect(view.queryByText('Biography')).toBeNull();
    fireEvent.press(view.getByText(more));
    expect(view.getByText('Biography')).toBeTruthy();
    expect(view.getByRole('button', { name: time })).toBeTruthy();
    fireEvent.press(view.getByText(more));
    expect(view.queryByText('Biography')).toBeNull();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('keeps a missing or mismatched DIRECT service closed', async () => {
    direct();
    mockClinics.data = [{ ...clinic, bookingMode: 'DIRECT', directServiceId: null }];
    const view = await renderIn('en');
    expect(view.getByText(i18n.getFixedT('en')('clinics.bookingSetupMissing'))).toBeTruthy();
    expect(view.queryByRole('button', { name: time })).toBeNull();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it.each(['ar', 'en'] as const)('shows the service description immediately and names the swap button in %s', async language => {
    const view = await renderIn(language);
    const t = i18n.getFixedT(language);
    const title = language === 'ar' ? 'جلسة إرشاد' : 'Counseling session';
    const description = language === 'ar' ? 'جلسة لمناقشة احتياجك' : 'Talk about your needs';
    fireEvent.press(view.getByText(title));
    expect(view.getByText(description)).toBeTruthy();
    expect(view.queryByText(t('employeeProfile.about'))).toBeNull();
    expect(view.queryByText(t('booking.changeService'))).toBeNull();
    fireEvent.press(view.getByRole('button', { name: t('booking.changeService') }));
    expect(view.getByText(language === 'ar' ? 'خدمة أخرى' : 'Other service')).toBeTruthy();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('restricts the practitioner list to the chosen service and clears it when changing services', async () => {
    mockTherapists.data = [
      { id: 'A', nameEn: 'Sara', serviceIds: ['s1'], isBookable: true },
      { id: 'B', nameEn: 'Noor', serviceIds: ['s1'], isBookable: true },
      { id: 'C', nameEn: 'Huda', serviceIds: ['s2'], isBookable: true },
      { id: 'D', nameEn: 'Disabled', serviceIds: ['s2'], isBookable: false },
    ];
    const view = await renderIn('en');
    const t = i18n.getFixedT('en');
    expect(view.queryByRole('tab')).toBeNull();
    expect(view.queryByText('Outside service')).toBeNull();
    expect(view.queryByText('Noor')).toBeNull();
    fireEvent.press(view.getByText('Counseling session'));
    expect(view.queryByText('Huda')).toBeNull();
    fireEvent.press(view.getByText('Noor'));
    expect(view.getByRole('button', { name: time })).toBeTruthy();
    expect(view.queryByText(t('booking.changeSpecialist'))).toBeNull();
    fireEvent.press(view.getByRole('button', { name: t('booking.changeSpecialist') }));
    expect(view.queryByRole('button', { name: time })).toBeNull();
    fireEvent.press(view.getByText('Sara'));
    fireEvent.press(view.getByRole('button', { name: t('booking.changeService') }));
    expect(view.queryByText('Sara')).toBeNull();
    fireEvent.press(view.getByText('Other service'));
    expect(view.getAllByText('Other service')).toHaveLength(1);
    expect(view.queryByText('Talk about your needs')).toBeNull();
    expect(view.getByText('Huda')).toBeTruthy();
    expect(view.queryByText('Disabled')).toBeNull();
    expect(mockPush).not.toHaveBeenCalled();
    fireEvent.press(view.getByRole('button', { name: time }));
    expect(mockPush.mock.calls[0][0].params).toMatchObject({ employeeId: 'C', serviceId: 's2', clinicId: 'clinic-1' });
  });

  it.each([true, false])('bypasses both single choices in a SERVICES clinic (client %s)', async signedIn => {
    if (!signedIn) mockAuthToken = null;
    mockClinics.data = [{ ...clinic, serviceIds: ['s1'], serviceCount: 1 }];
    const view = await renderIn('en');
    expect(view.getByText('Counseling session')).toBeTruthy();
    expect(view.queryByText('Other service')).toBeNull();
    expect(view.queryByRole('button', { name: i18n.getFixedT('en')('booking.changeService') })).toBeNull();
    fireEvent.press(view.getByRole('button', { name: time }));
    expect(mockPush.mock.calls[0][0].pathname).toBe(signedIn ? '/(client)/booking/confirm' : '/public-booking/confirm');
    expect(mockPush.mock.calls[0][0].params).toMatchObject({ employeeId: 'employee-1', serviceId: 's1', clinicId: 'clinic-1' });
  });

  it.each(['catalog', 'therapists'])('blocks stale %s and retries the failing read', async resource => {
    direct();
    const query = resource === 'catalog' ? mockCatalog : mockTherapists;
    query.isError = true;
    const view = await renderIn('en');
    expect(view.queryByRole('button', { name: time })).toBeNull();
    fireEvent.press(view.getByText(i18n.getFixedT('en')('common.retry')));
    expect(query.refetch).toHaveBeenCalledTimes(1);
  });
});
