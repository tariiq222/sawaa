import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { RefreshControl, ScrollView, StyleSheet } from 'react-native';

const mockPush = jest.fn();
const mockHome = jest.fn();
const mockCards = jest.fn();
const mockCardRefetch = jest.fn();
let mockSignedIn = false;
let mockUserOverride: unknown = undefined;
let mockFocusCallback: () => void;

jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }), useFocusEffect: (callback: () => void) => { mockFocusCallback = callback; require('react').useEffect(callback, [callback]); } }));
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
jest.mock('@/theme/sawaa/useSawaaColors', () => ({ useSawaaColors: () => ({ teal: { 600: 'teal', 700: 'teal' }, ink: { 900: 'black' }, glass: { opaqueBg: 'white' } }) }));
jest.mock('@/theme/sawaa', () => ({ AquaBackground: ({ children }: { children: React.ReactNode }) => children }));
jest.mock('@/theme/components/Glass', () => ({ Glass: ({ children, onPress }: { children: React.ReactNode; onPress?: () => void }) => onPress ? <>{children}</> : <>{children}</> }));
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return { __esModule: true, default: { View }, Easing: { out: () => null, cubic: () => null }, FadeInDown: { duration: () => ({ easing: () => null, delay: () => ({ duration: () => ({ easing: () => null }) }) }), delay: () => ({ duration: () => ({ easing: () => null }) }) } };
});
jest.mock('@/hooks/queries', () => ({
  useHome: (enabled: boolean) => mockHome(enabled),
  useMobileHomeCards: () => mockCards(),
  useTherapists: () => ({ data: [], refetch: jest.fn() }),
  usePublicCatalog: () => ({ data: { services: [] }, refetch: jest.fn() }),
  useClinics: () => ({ data: [], refetch: jest.fn() }),
  usePackagePurchases: () => ({ data: [], refetch: jest.fn() }),
  useGroupSessions: () => ({ data: [], refetch: jest.fn() }),
  usePackageFamilies: () => ({ data: [], refetch: jest.fn() }),
  useClientEmailStatus: () => ({ data: undefined }),
}));
jest.mock('@/components/features/home/HomeAssessmentServices', () => ({ HomeAssessmentServices: () => null }));
jest.mock('@/components/features/home/HomeTopBar', () => ({ HomeTopBar: () => null }));
jest.mock('@/components/features/home/HomeCardsCarousel', () => ({ HomeCardsCarousel: ({ signedIn }: { signedIn: boolean }) => {
  const { Text } = require('react-native');
  return <Text>{signedIn ? 'cards-client' : 'cards-guest'}</Text>;
} }));
jest.mock('@/components/features/home/PackageBalanceCard', () => ({ PackageBalanceCard: () => { const { Text } = require('react-native'); return <Text>balance</Text>; } }));
jest.mock('@/components/features/home/HomeServicesGrid', () => ({ HomeServicesGrid: () => null }));
jest.mock('@/components/features/home/SupportSessions', () => ({ SupportSessions: () => null }));
jest.mock('@/components/features/home/TherapistsRow', () => ({ TherapistsRow: () => null }));
jest.mock('@/components/features/home/HomeSectionHeading', () => ({ HomeSectionHeading: () => null }));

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
    mockHome.mockReset();
    mockHome.mockReturnValue({ data: undefined, isLoading: false, refetch: jest.fn() });
    mockCardRefetch.mockReset();
    mockCards.mockReset();
    mockCards.mockReturnValue({ data: [{ id: 'fixture-card' }], refetch: mockCardRefetch });
    mockPush.mockClear();
  });

  afterEach(() => jest.useRealTimers());

  it('renders public sections without a standalone login action or private portal request', () => {
    const screen = render(<HomeScreen />);
    expect(screen.queryByText('auth.login')).toBeNull();
    expect(mockHome).toHaveBeenCalledWith(false);
    expect(screen.getByText('cards-guest')).toBeTruthy();
    expect(mockCards).toHaveBeenCalledTimes(1);
  });

  it('shows private upcoming data for signed-in clients', () => {
    mockSignedIn = true;
    mockHome.mockReturnValue({ data: { upcomingBookings: [booking('fixture-booking', '2026-10-09T13:00:00Z')], unreadNotifications: [] }, isLoading: false, refetch: jest.fn() });
    const screen = render(<HomeScreen />);
    expect(mockHome).toHaveBeenCalledWith(true);
    expect(screen.getAllByText(/4:00 PM/).length).toBeGreaterThan(0);
    expect(screen.getByText('balance')).toBeTruthy();
    expect(screen.queryByText('auth.login')).toBeNull();
    expect(screen.getByText('cards-client')).toBeTruthy();
  });

  it('does not request private home data or render client upcoming sections for staff users', () => {
    mockSignedIn = true;
    mockUserOverride = { role: 'EMPLOYEE', firstName: 'طبيب' };
    mockHome.mockReturnValue({ data: { upcomingBookings: [], unreadNotifications: [] }, isLoading: false, refetch: jest.fn() });

    const screen = render(<HomeScreen />);

    expect(mockHome).toHaveBeenCalledWith(false);
    expect(screen.queryByText('home.upcomingAppointment')).toBeNull();
    expect(screen.queryByText('balance')).toBeNull();
    expect(screen.getByText('cards-guest')).toBeTruthy();
  });

  it('refetches public home cards when the guest refreshes the home screen', async () => {
    const screen = render(<HomeScreen />);
    fireEvent(screen.UNSAFE_getByType(RefreshControl), 'refresh');
    await waitFor(() => expect(mockCardRefetch).toHaveBeenCalledTimes(1));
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

  it('keeps the feature tile quiet, with no dead button, when no valid future appointment remains, and books from the new appointment tile', () => {
    mockSignedIn = true;
    mockHome.mockReturnValue({ data: { upcomingBookings: [booking('past', '2026-10-09T11:00:00Z')] }, isLoading: false, refetch: jest.fn() });
    const screen = render(<HomeScreen />);
    expect(screen.getByTestId('up-next-empty')).toBeTruthy();
    expect(screen.getByText('home.noUpcoming')).toBeTruthy();
    expect(screen.getByText('home.noUpcomingHint')).toBeTruthy();
    expect(screen.queryByText('home.appointmentDetails')).toBeNull();
    fireEvent.press(screen.getByText('home.newAppointment'));
    expect(mockPush).toHaveBeenCalledWith('/(client)/clinics');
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

  it('gives guests the sign-in tile and a new appointment entry that opens the public clinics list', () => {
    const screen = render(<HomeScreen />);
    expect(screen.getByTestId('guest-home-tile')).toBeTruthy();
    expect(screen.queryByTestId('up-next-empty')).toBeNull();
    fireEvent.press(screen.getByText('guest.signInOrRegister'));
    expect(mockPush).toHaveBeenCalledWith('/(auth)/login');
    fireEvent.press(screen.getByText('home.newAppointment'));
    expect(mockPush).toHaveBeenCalledWith('/public-list/clinics');
  });

  it('pads the scroll content so the last section clears the floating tab bar, for guests and clients', () => {
    const expected = getTabBarInset(0);
    const guest = render(<HomeScreen />);
    expect(StyleSheet.flatten(guest.UNSAFE_getByType(ScrollView).props.contentContainerStyle).paddingBottom).toBe(expected);
    guest.unmount();
    mockSignedIn = true;
    const client = render(<HomeScreen />);
    expect(StyleSheet.flatten(client.UNSAFE_getByType(ScrollView).props.contentContainerStyle).paddingBottom).toBe(expected);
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
    expect(screen.getByText('3:30 PM')).toBeTruthy();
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
