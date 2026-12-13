import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { RefreshControl, StyleSheet } from 'react-native';

const mockPush = jest.fn();
const mockHistory = jest.fn();
const mockCards = { data: [{ id: 'a', titleAr: 'بطاقة', titleEn: 'Admin card', destination: 'CLINICS' }], refetch: jest.fn() };
const mockHome = jest.fn();
const mockRefresh = jest.fn();
const mockNavigate = jest.fn();
const mockGroups = { data: [] as { isPublic: boolean; id?: string; nameEn?: string }[], isError: false, isStale: false, isFetching: false, refetch: mockRefresh };
const mockPackages = { data: [] as { isPublic: boolean; isActive?: boolean; id?: string; nameEn?: string; imageUrl?: string }[], isError: false, refetch: jest.fn() };
const mockCredits = { data: [{ status: 'ACTIVE', credits: [{ totalQuantity: 4, remaining: 2, serviceIsBookable: true, serviceId: 'scale', employeeId: 'p', durationOptionId: 'd' }] }], refetch: jest.fn() };
const mockTherapists = { data: [{ id: 'p', nameEn: 'Sara', specialty: 'Family', slug: 'sara', serviceIds: ['scale'], isBookable: true }], refetch: jest.fn() };
const mockCatalog = { data: { departments: [], categories: [{ id: 'tests', kind: 'SERVICE_GROUP', nameAr: 'القياس والتقويم', nameEn: null }],
  services: [{ id: 'scale', nameEn: 'Assessment', categoryId: 'tests' }] }, refetch: jest.fn() };
let mockSignedIn = false;
let mockUserOverride: unknown = undefined;
let mockFocusCallback: () => void;

jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, navigate: mockNavigate }), useFocusEffect: (callback: () => void) => { mockFocusCallback = callback; require('react').useEffect(callback, [callback]); } }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/hooks/useDir', () => ({ useDir: () => ({ isRTL: false, locale: 'en', textAlign: 'left', row: 'row', writingDirection: 'ltr', alignStart: 'flex-start', alignEnd: 'flex-end' }) }));
jest.mock('@/hooks/use-redux', () => ({
  useAppSelector: (selector: (state: unknown) => unknown) =>
    selector({
      auth: {
        token: mockSignedIn ? 'token' : null,
        user: mockSignedIn
          ? mockUserOverride !== undefined
            ? mockUserOverride
            : { firstName: 'أمل' }
          : null,
      },
    }),
}));
jest.mock('@/hooks/useA11y', () => ({ useReduceMotion: () => true, useReducedTransparency: () => false, useIncreasedContrast: () => false }));
jest.mock('@/theme/fonts', () => ({ getFontName: () => 'System' }));
jest.mock('@/theme/ThemeProvider', () => ({ useTheme: () => ({ scheme: 'light' }) }));
jest.mock('@/hooks/useUnreadCount', () => ({ useUnreadCount: () => ({ count: 0 }) }));
jest.mock('@/theme/sawaa/useSawaaColors', () => ({ useSawaaColors: () => require('@/theme/sawaa/tokens').getSawaaColors('light') }));
jest.mock('@/theme/sawaa', () => ({ AquaBackground: ({ children }: { children: React.ReactNode }) => children }));
jest.mock('@/theme/components/Glass', () => ({ Glass: require('react-native').View }));
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return { __esModule: true, default: { View }, Easing: { out: () => null, cubic: () => null }, FadeInDown: { duration: () => ({ easing: () => null, delay: () => ({ duration: () => ({ easing: () => null }) }) }), delay: () => ({ duration: () => ({ easing: () => null }) }) } };
});
jest.mock('@/hooks/queries', () => ({
  useMobileHomeCards: () => mockCards,
  useClientBookings: () => mockHistory(),
  useHome: (enabled: boolean) => mockHome(enabled),
  useTherapists: () => mockTherapists,
  usePublicCatalog: () => mockCatalog,
  usePackagePurchases: () => mockCredits,
  useGroupSessions: () => mockGroups,
  usePackageFamilies: () => mockPackages,
  useClientEmailStatus: () => ({ data: undefined }),
}));
import HomeScreen from '../(client)/(tabs)/home';
import { getTabBarInset } from '@/theme/sawaa/useTabBarInset';

function booking(id: string, scheduledAt: string, status = 'CONFIRMED') {
  return { id, scheduledAt, endsAt: new Date(Date.parse(scheduledAt) + 3_600_000).toISOString(), date: '2026-10-09', startTime: '16:00', endTime: '17:00', status, type: 'in_person', employee: null, service: null, zoomJoinUrl: null };
}

describe('shared home', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-10-09T12:00:00Z'));
    mockSignedIn = false;
    mockUserOverride = undefined;
    mockHistory.mockReset().mockReturnValue({ data: { items: [] } });
    mockHome.mockReset();
    mockHome.mockReturnValue({ data: undefined, isLoading: false, refetch: jest.fn() });
    mockGroups.data = [{ id: 'g', isPublic: true, nameEn: 'Group' }];
    mockPackages.data = [{ id: 'b', isPublic: true, nameEn: 'Bundle', imageUrl: 'https://example.com/b.webp' }];
    mockGroups.isError = false;
    mockGroups.isStale = false;
    mockGroups.isFetching = false;
    mockRefresh.mockClear();
    mockNavigate.mockClear();
    mockPush.mockClear();
  });

  afterEach(() => jest.useRealTimers());

  it.each([false, true])('keeps the admin slider above shortcuts without mounting a directory (client %s)', signedIn => {
    mockSignedIn = signedIn;
    const screen = render(<HomeScreen />);
    expect(screen.queryByTestId('home-results')).toBeNull();
    expect(screen.queryByTestId('home-shortcut-clinic')).toBeNull();
    const tree = JSON.stringify(screen.toJSON(), ['children', 'props', 'testID']);
    expect(tree.indexOf('Admin card')).toBeGreaterThan(tree.indexOf('home-search'));
    expect(tree.indexOf('Admin card')).toBeLessThan(tree.indexOf('home-shortcut-program'));
    if (signedIn) expect(tree.indexOf('home.packageBalance')).toBeGreaterThan(tree.indexOf('home-shortcut-program'));
    else expect(mockHistory).not.toHaveBeenCalled();
    fireEvent.press(screen.getByLabelText('tabs.profile'));
    expect(mockPush).toHaveBeenLastCalledWith(signedIn ? '/(client)/account' : '/guest-account');
    fireEvent.press(screen.getByTestId('home-shortcut-assessment'));
    expect(screen.queryByText('Clinic')).toBeNull();
    fireEvent.press(screen.getByText('Assessment'));
    expect(mockPush).toHaveBeenLastCalledWith(expect.objectContaining(signedIn
      ? { pathname: '/(client)/therapists', params: expect.objectContaining({ serviceId: 'scale' }) }
      : { pathname: '/public-detail/[kind]/[id]', params: { kind: 'service', id: 'scale' } }));
  });

  it.each([false, true])('shows discovery below booking without campaigns and routes each audience (client %s)', signedIn => {
    mockSignedIn = signedIn;
    mockGroups.data = [];
    mockPackages.data = [];
    const original = mockCatalog.data;
    const cards = mockCards.data;
    mockCards.data = [];
    mockCatalog.data = { ...original, categories: [{ id: 'tests', kind: 'CLINIC', nameAr: 'عيادة النمو', nameEn: null }] };
    try {
      const screen = render(<HomeScreen />);
      const tree = JSON.stringify(screen.toJSON(), ['children', 'props', 'testID']);
      expect(tree.indexOf('home.exploreClinics')).toBeGreaterThan(tree.indexOf('home-new-appointment'));
      expect(tree.indexOf('home.meetSpecialists')).toBeGreaterThan(tree.indexOf('home.exploreClinics'));
      expect(screen.queryByTestId(/^home-shortcut-/)).toBeNull();
      fireEvent.press(screen.getByText('عيادة النمو'));
      expect(mockPush).toHaveBeenLastCalledWith({ pathname: signedIn ? '/(client)/clinic/[id]' : '/public-clinic/[id]', params: { id: 'tests' } });
      fireEvent.press(screen.getByText('Sara'));
      expect(mockPush).toHaveBeenLastCalledWith(signedIn
        ? { pathname: '/(client)/employee/[id]', params: { id: 'sara', steps: '3' } }
        : { pathname: '/public-detail/[kind]/[id]', params: { id: 'sara', kind: 'therapist' } });
      fireEvent.press(screen.getByLabelText('home.seeAll — home.exploreClinics'));
      expect(mockNavigate).toHaveBeenLastCalledWith(signedIn ? '/(client)/(tabs)/clinics-tab' : '/(guest)/clinics-tab');
      fireEvent.press(screen.getByLabelText('home.seeAll — home.meetSpecialists'));
      expect(mockNavigate).toHaveBeenLastCalledWith(signedIn ? '/(client)/(tabs)/specialists-tab' : '/(guest)/specialists-tab');
    } finally {
      mockCatalog.data = original;
      mockCards.data = cards;
    }
  });

  it('omits empty rows and limits the portrait preview even for large directories', () => {
    const original = mockTherapists.data;
    try {
      mockTherapists.data = [];
      const screen = render(<HomeScreen />);
      expect(screen.queryByText('home.exploreClinics')).toBeNull();
      expect(screen.queryByText('home.meetSpecialists')).toBeNull();
      expect(screen.queryByText('home.seeAll')).toBeNull();
      mockTherapists.data = Array.from({ length: 30 }, (_, i) => ({ ...original[0], id: String(i) }));
      screen.rerender(<HomeScreen />);
      expect(screen.queryByText('home.exploreClinics')).toBeNull();
      expect(screen.getAllByText('Sara')).toHaveLength(6);
      expect(screen.getAllByText('Family')).toHaveLength(6);
      fireEvent.press(screen.getByTestId('home-search'));
      expect(screen.queryByText('home.meetSpecialists')).toBeNull();
    } finally {
      mockTherapists.data = original;
    }
  });

  it('offers booking from active credit without silently picking a package', () => {
    mockSignedIn = true;
    const view = render(<HomeScreen />);
    fireEvent.press(view.getByText('packages.book'));
    expect(mockPush).toHaveBeenCalledWith('/(client)/packages/purchases');
    mockCredits.data[0].credits[0].remaining = 0;
    view.rerender(<HomeScreen />);
    expect(view.queryByText('packages.book')).toBeNull();
    mockCredits.data[0].credits[0].remaining = 2;
  });

  it('rebooks an available previous practitioner and drops an obsolete choice', () => {
    mockSignedIn = true;
    const last = { employeeId: 'p', status: 'completed', serviceId: 'scale' };
    mockHistory.mockReturnValue({ data: { items: [last] } });
    const view = render(<HomeScreen />);
    fireEvent.press(view.getByTestId('home-rebook'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/(client)/employee/[id]', params: { id: 'sara', serviceId: 'scale' } });
    mockHistory.mockReturnValue({ data: { items: [{ ...last, employeeId: 'missing' }] } });
    view.rerender(<HomeScreen />);
    expect(view.queryByTestId('home-rebook')).toBeNull();
  });

  it('omits empty and nonpublic sections and keeps a failed shortcut available for recovery', () => {
    mockGroups.data = [];
    mockPackages.data = [{ isPublic: false }, { isPublic: true, isActive: false }];
    const screen = render(<HomeScreen />);
    expect(screen.queryByTestId('home-shortcut-program')).toBeNull();
    expect(screen.queryByTestId('home-shortcut-package')).toBeNull();
    expect(screen.getAllByTestId(/^home-shortcut-/)).toHaveLength(1);
    mockGroups.isError = true;
    screen.rerender(<HomeScreen />);
    expect(screen.getByTestId('home-shortcut-program')).toBeTruthy();
    mockGroups.isError = false;
    mockGroups.data = [{ id: 'g', isPublic: true, nameEn: 'Group' }];
    screen.rerender(<HomeScreen />);
    expect(screen.getByTestId('home-shortcut-program')).toBeTruthy();
  });

  it('refreshes stale shortcut availability on return, without duplicating a pending read', () => {
    const view = render(<HomeScreen />);
    expect(mockRefresh).not.toHaveBeenCalled();
    mockGroups.isStale = true;
    act(() => { mockFocusCallback(); });
    expect(mockRefresh).toHaveBeenCalledTimes(1);
    mockGroups.isFetching = true;
    view.rerender(<HomeScreen />);
    act(() => { mockFocusCallback(); });
    expect(mockRefresh).toHaveBeenCalledTimes(1);
  });

  it('shows private upcoming data for signed-in clients', () => {
    mockSignedIn = true;
    mockHome.mockReturnValue({ data: { upcomingBookings: [booking('fixture-booking', '2026-10-09T13:00:00Z')], unreadNotifications: [] }, isLoading: false, refetch: jest.fn() });
    const screen = render(<HomeScreen />);
    expect(mockHome).toHaveBeenCalledWith(true);
    expect(screen.getAllByText(/4:00 PM/).length).toBeGreaterThan(0);
    expect(screen.getByText('home.packageBalance')).toBeTruthy();
    expect(screen.queryByText('auth.login')).toBeNull();
    expect(screen.getByTestId('home-search')).toBeTruthy();
  });

  it('does not request private home data or render client upcoming sections for staff users', () => {
    mockSignedIn = true;
    mockUserOverride = { role: 'EMPLOYEE', firstName: 'طبيب' };
    mockHome.mockReturnValue({ data: { upcomingBookings: [], unreadNotifications: [] }, isLoading: false, refetch: jest.fn() });

    const screen = render(<HomeScreen />);

    expect(mockHome).toHaveBeenCalledWith(false);
    expect(screen.queryByText('home.upcomingAppointment')).toBeNull();
    expect(screen.queryByText('home.packageBalance')).toBeNull();
    expect(screen.getByTestId('guest-home-tile')).toBeTruthy();
  });

  it('refetches shortcut availability when the guest refreshes the home screen', async () => {
    const screen = render(<HomeScreen />);
    fireEvent(screen.UNSAFE_getByType(RefreshControl), 'refresh');
    await waitFor(() => expect(mockRefresh).toHaveBeenCalledTimes(1));
  });
  it('skips stale and terminal bookings and shows the nearest future appointment from unsorted cached data', () => {
    mockSignedIn = true;
    mockHome.mockReturnValue({ data: { upcomingBookings: [
      booking('past', '2026-10-09T11:00:00Z'),
      booking('cancelled', '2026-10-09T12:01:00Z', 'CANCELLED'),
      booking('completed', '2026-10-09T12:02:00Z', 'COMPLETED'),
      booking('expired', '2026-10-09T12:03:00Z', 'EXPIRED'),
      booking('no-show', '2026-10-09T12:04:00Z', 'NO_SHOW'),
      booking('later', '2026-10-09T14:00:00Z'),
      booking('nearest', '2026-10-09T13:00:00Z', 'deposit_paid'),
    ] }, isLoading: false, refetch: jest.fn() });
    const screen = render(<HomeScreen />);
    expect(screen.getAllByText(/4:00 PM/).length).toBeGreaterThan(0);
    fireEvent.press(screen.getByRole('button', { name: /home.appointmentDetails/ }));
    expect(mockPush).toHaveBeenCalledWith('/(client)/appointment/nearest');
  });

  it('flips the card to live when the appointment starts and to the next one when it ends, without waiting for a network response', () => {
    mockSignedIn = true;
    const refetch = jest.fn();
    mockHome.mockReturnValue({ data: { upcomingBookings: [booking('first', '2026-10-09T12:00:01Z'), booking('second', '2026-10-09T14:00:00Z')] }, isLoading: false, refetch });
    const screen = render(<HomeScreen />);
    expect(screen.getByText('home.upcomingAppointment')).toBeTruthy();
    act(() => { jest.advanceTimersByTime(1001); });
    expect(screen.getByText('home.liveLabel')).toBeTruthy();
    expect(refetch).toHaveBeenCalled();
    fireEvent.press(screen.getByRole('button', { name: /home.appointmentDetails/ }));
    expect(mockPush).toHaveBeenCalledWith('/(client)/appointment/first');
    act(() => { jest.advanceTimersByTime(3_600_000); });
    expect(screen.getByText('home.upcomingAppointment')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: /home.appointmentDetails/ }));
    expect(mockPush).toHaveBeenCalledWith('/(client)/appointment/second');
  });

  it('offers booking without a redundant empty appointment card', () => {
    mockSignedIn = true;
    const screen = render(<HomeScreen />);
    expect(screen.queryByTestId('up-next-empty')).toBeNull();
    fireEvent.press(screen.getByTestId('home-new-appointment'));
    expect(mockNavigate).toHaveBeenCalledWith('/(client)/(tabs)/clinics-tab');
  });

  it('keeps the cached appointment and shows an error row with retry when the home query fails', () => {
    mockSignedIn = true;
    const refetch = jest.fn();
    mockHome.mockReturnValue({ data: { upcomingBookings: [booking('cached', '2026-10-09T13:00:00Z')] }, isLoading: false, isError: true, refetch });
    const screen = render(<HomeScreen />);
    expect(screen.getByTestId('up-next-feature')).toBeTruthy();
    expect(screen.getByText('home.sectionLoadError')).toBeTruthy();
    refetch.mockClear();
    fireEvent.press(screen.getByRole('button', { name: 'common.retry' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('shows the error tile alone when the home query failed with no data', () => {
    mockSignedIn = true;
    mockHome.mockReturnValue({ data: undefined, isLoading: false, isError: true, refetch: jest.fn() });
    const screen = render(<HomeScreen />);
    expect(screen.getByTestId('up-next-error')).toBeTruthy();
    expect(screen.queryByTestId('up-next-error-row')).toBeNull();
  });

  it('offers one account entry, one appointment entry and inline directory search for guests', () => {
    const screen = render(<HomeScreen />);
    expect(mockHome).toHaveBeenCalledWith(false);
    expect(screen.queryByTestId('up-next-empty')).toBeNull();
    expect(screen.queryByText('guest.signInOrRegister')).toBeNull();
    expect(screen.queryByRole('button', { name: 'auth.login' })).toBeNull();
    fireEvent.press(screen.getByTestId('home-account'));
    expect(mockPush).toHaveBeenCalledWith('/guest-account');
    fireEvent.press(screen.getByTestId('home-new-appointment'));
    expect(mockNavigate).toHaveBeenCalledWith('/(guest)/clinics-tab');
    expect(mockPush).toHaveBeenCalledTimes(1);
    fireEvent.press(screen.getByTestId('home-search'));
    fireEvent.changeText(screen.getByTestId('home-search-input'), 'Family');
    expect(screen.getByText('Sara')).toBeTruthy();
    expect(screen.queryByText('Clinic')).toBeNull();
    expect(mockNavigate).toHaveBeenCalledTimes(1);
    fireEvent.press(screen.getByText('Sara'));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/public-detail/[kind]/[id]', params: { kind: 'therapist', id: 'sara' } });
  });

  it('pads the scroll content so the last section clears the floating tab bar, for guests and clients', () => {
    const expected = getTabBarInset(0);
    const guest = render(<HomeScreen />);
    expect(StyleSheet.flatten(guest.getByTestId('home-scroll').props.contentContainerStyle).paddingBottom).toBe(expected);
    guest.unmount();
    mockSignedIn = true;
    const client = render(<HomeScreen />);
    expect(StyleSheet.flatten(client.getByTestId('home-scroll').props.contentContainerStyle).paddingBottom).toBe(expected);
  });

  it('re-evaluates cached appointments and refreshes when the home tab regains focus', () => {
    mockSignedIn = true;
    const refetch = jest.fn();
    mockHome.mockReturnValue({ data: { upcomingBookings: [booking('first', '2026-10-09T12:30:00Z'), booking('second', '2026-10-09T13:00:00Z')] }, isLoading: false, refetch });
    const screen = render(<HomeScreen />);
    refetch.mockClear();
    act(() => { jest.setSystemTime(new Date('2026-10-09T12:45:00Z')); mockFocusCallback(); });
    // The 12:30 session is still running (ends 13:30), so it stays on the card as live.
    expect(screen.getByText('home.liveLabel')).toBeTruthy();
    expect(screen.getByText('3:30 PM – 4:30 PM')).toBeTruthy();
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('clears the expiry refresh timer when home unmounts', () => {
    mockSignedIn = true;
    const refetch = jest.fn();
    mockHome.mockReturnValue({ data: { upcomingBookings: [booking('first', '2026-10-09T12:00:01Z')] }, isLoading: false, refetch });
    const screen = render(<HomeScreen />);
    refetch.mockClear();
    screen.unmount();
    act(() => { jest.advanceTimersByTime(1001); });
    expect(refetch).not.toHaveBeenCalled();
  });

});
