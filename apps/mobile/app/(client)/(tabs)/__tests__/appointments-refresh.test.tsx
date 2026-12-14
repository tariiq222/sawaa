import React from 'react';
import { RefreshControl } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AppointmentsScreen from '../appointments';

const mockList = jest.fn();
const mockPush = jest.fn();
const mockPurchases = jest.fn();
jest.mock('@/services/client', () => ({ clientBookingsService: { list: (params: unknown) => mockList(params) } }));
jest.mock('@/hooks/queries', () => ({
  ...jest.requireActual('@/hooks/queries/useClientBookings'),
  usePackagePurchases: () => mockPurchases(),
}));
jest.mock('react-native-reanimated', () => ({ __esModule: true, default: { View: require('react-native').View } }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('@/hooks/useTabScrollRef', () => ({ useTabScrollRef: () => null }));
jest.mock('@/theme/sawaa/useTabBarInset', () => ({ useTabBarInset: () => 0 }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('@/theme/sawaa', () => ({ ...jest.requireActual('@/theme/sawaa/tokens'), AquaBackground: require('react-native').View }));
jest.mock('@/theme/sawaa/useSawaaColors', () => ({ useSawaaColors: () => jest.requireActual('@/theme/sawaa/tokens').getSawaaColors('light') }));
jest.mock('@/hooks/useDir', () => ({ useDir: () => ({ locale: 'en', row: 'row', textAlign: 'left' }) }));
jest.mock('@/hooks/useA11y', () => ({ useReduceMotion: () => true }));
jest.mock('@/theme/fonts', () => ({ getFontName: () => 'System' }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/components/ui/Chip', () => ({ Chip: ({ label, onPress }: {label: string; onPress: () => void}) => {
  const { Text } = require('react-native');
  return <Text onPress={onPress}>{label}</Text>;
} }));
jest.mock('@/theme/sawaa/GlassSurface', () => ({ GlassSurface: require('react-native').Pressable }));
beforeEach(() => {
  mockList.mockReset();
  mockPurchases.mockReset().mockReturnValue({ data: [] });
});
jest.mock('@/components/ui/EmptyState', () => ({ EmptyState: ({title}: { title: string }) => {
  const { Text } = require('react-native');
  return <Text>{title}</Text>;
} }));
jest.mock('@/components/ui/Skeleton', () => ({ Skeleton: () => null }));
jest.mock('@/components/features/appointments/AppointmentRowCard', () => ({ AppointmentRowCard: () => null }));

it('pulling to refresh an already loaded tab issues only one new request, even while the response is slow', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const empty = { items: [], meta: { hasNextPage: false } };
  let finish!: () => void;
  const slow = new Promise<void>(resolve => { finish = resolve; });
  mockList.mockResolvedValueOnce(empty).mockImplementation(() => slow.then(() => empty));
  const view = render(<QueryClientProvider client={client}><AppointmentsScreen /></QueryClientProvider>);
  await view.findByText('appointments.noUpcoming');
  expect(mockList).toHaveBeenCalledTimes(1);
  const refresh = () => view.UNSAFE_getByType(RefreshControl).props.onRefresh();
  act(() => { refresh(); refresh(); });
  const reads = mockList.mock.calls.length;
  await act(async () => finish());
  await waitFor(() => expect(client.isFetching()).toBe(0));
  view.unmount();
  client.clear();
  expect(reads).toBe(2);
});

it('offers balance and purchases only on upcoming appointments, and hides spent balances', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  mockList.mockResolvedValue({ items: [], meta: { hasNextPage: false } });
  mockPurchases.mockReturnValue({ data: [{ status: 'ACTIVE', credits: [{ totalQuantity: 4, remaining: 2 }] }] });
  const view = render(<QueryClientProvider client={client}><AppointmentsScreen /></QueryClientProvider>);
  await view.findByText('appointments.noUpcoming');
  fireEvent.press(view.getByText('home.packageBalance'));
  expect(mockPush).toHaveBeenCalledWith('/(client)/packages/purchases');
  fireEvent.press(view.getByText('appointments.past'));
  expect(view.queryByText('home.packageBalance')).toBeNull();
  mockPurchases.mockReturnValue({ data: [{ status: 'ACTIVE', credits: [{ totalQuantity: 4, remaining: 0 }] }] });
  fireEvent.press(view.getByText('appointments.upcoming'));
  expect(view.queryByText('home.packageBalance')).toBeNull();
  view.unmount();
  client.clear();
});
