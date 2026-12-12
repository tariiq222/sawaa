import React from 'react';
import { View } from 'react-native';
import { act, render } from '@testing-library/react-native';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }), useFocusEffect: () => undefined }));
jest.mock('@react-navigation/native', () => ({ useFocusEffect: () => undefined }));
jest.mock('expo-constants', () => ({ __esModule: true, default: { nativeApplicationVersion: '9.7.3', nativeBuildVersion: '42' } }));
jest.mock('expo-application', () => ({ nativeApplicationVersion: '9.7.3', nativeBuildVersion: '42' }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('react-native-reanimated', () => { const animation = { duration: () => animation, delay: () => animation, easing: () => animation }; return { __esModule: true, default: { View: require('react-native').View }, FadeInDown: animation, Easing: { out: () => undefined, cubic: undefined } }; });
jest.mock('@/theme/useTheme', () => ({ useTheme: () => ({ scheme: 'light', theme: require('@/theme/tokens').buildTheme(null, 'light') }) }));
jest.mock('@/theme/sawaa', () => ({ ...jest.requireActual('@/theme/sawaa/tokens'), AquaBackground: require('react-native').View }));
jest.mock('@/theme/components/Glass', () => ({ Glass: ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) => require('react').createElement(require('react-native').Pressable, props, children) }));
jest.mock('@/theme/sawaa/useSawaaColors', () => ({ useSawaaColors: () => jest.requireActual('@/theme/sawaa/tokens').getSawaaColors('light') }));
jest.mock('@/theme/fonts', () => ({ getFontName: () => 'System' }));
let mockReduced = true;
jest.mock('@/hooks/useA11y', () => ({ ...jest.requireActual('@/hooks/useA11y'), useReduceMotion: () => mockReduced }));
jest.mock('@/hooks/use-redux', () => ({ useAppSelector: () => ({ id: 'client', firstName: 'Test', lastName: 'User', email: 'test@example.com', emailVerified: true }), useAppDispatch: () => jest.fn() }));
jest.mock('@/stores/slices/auth-slice', () => ({ logout: jest.fn(), setUser: jest.fn() }));
jest.mock('@/services/auth', () => ({ authService: { getProfile: jest.fn(), logout: jest.fn() } }));
jest.mock('@/hooks/queries', () => ({ useBranding: () => ({ data: {} }), usePublicBranches: () => ({ data: [] }), usePublicBranch: () => ({ data: undefined }), useSummary: () => ({ data: { totalBookings: 2, lastVisit: '2026-10-07T09:00:00Z', outstandingBalance: 5000 }, refetch: jest.fn() }) }));
jest.mock('@/components/features/auth/UnverifiedEmailBanner', () => ({ UnverifiedEmailBanner: () => null }));
jest.mock('@/hooks/use-notifications', () => ({ useNotifications: () => ({ notifications: [{ id: 'n1', titleAr: 'تذكير', titleEn: 'Reminder', bodyAr: 'تفاصيل', bodyEn: 'Details', createdAt: '2026-10-07T09:00:00Z', type: 'booking_reminder', isRead: false }], unreadCount: 1, loading: false, refreshing: false, refresh: jest.fn(), loadMore: jest.fn(), hasMore: false, loadingMore: false, loadError: false, markAsRead: jest.fn(), markAllAsRead: jest.fn() }) }));
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@/hooks/queries/usePushPreference', () => ({ usePushPreference: () => ({ query: { data: { enabled: true, permitted: true }, isPending: false, isError: false, refetch: jest.fn() }, mutation: { mutateAsync: jest.fn(), isPending: false } }) }));
jest.mock('@/hooks/queries/useClientProfile', () => ({ useUpdateClientProfile: () => ({ mutateAsync: jest.fn() }) }));
import i18n from '@/i18n';
import ClientProfile from '../../app/(client)/(tabs)/account';
import EmployeeProfile from '../../app/(employee)/(tabs)/profile';
import Notifications from '../../app/(client)/notifications';

it.each([['ar', 'جلسات', 'آخر موعد', 'مبلغ مستحق'], ['en', 'Sessions', 'Last visit', 'Outstanding']])('translates client summary labels in %s', async (locale, sessions, lastVisit, outstanding) => {
  await act(async () => { await i18n.changeLanguage(locale); });
  const screen = render(<ClientProfile />);
  for (const label of [sessions, lastVisit, outstanding]) expect(screen.getByText(label)).toBeTruthy();
});
it.each([['ar', 'عن التطبيق', 'الإصدار', 'رقم البناء'], ['en', 'About', 'Version', 'Build']])('uses the installed employee app version (no build number) and translated About section in %s', async (locale, about, version, build) => {
  await act(async () => { await i18n.changeLanguage(locale); });
  const screen = render(<EmployeeProfile />);
  expect(screen.getByText('9.7.3')).toBeTruthy();
  expect(screen.queryByText('42')).toBeNull();
  expect(screen.getByText(about)).toBeTruthy();
  expect(screen.getByText(version)).toBeTruthy();
  expect(screen.queryByText(build)).toBeNull();
  expect(screen.queryByText(/1\.0\.0/)).toBeNull();
});
it.each([['client profile', ClientProfile], ['employee profile', EmployeeProfile], ['notifications', Notifications]] as const)('%s omits all entering callbacks for reduced motion', (_name, Component) => {
  mockReduced = true;
  const screen = render(<Component />);
  expect(screen.UNSAFE_getAllByType(View).filter((view) => view.props.entering !== undefined)).toHaveLength(0);
});
