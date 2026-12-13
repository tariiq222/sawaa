import React from 'react';
import { RefreshControl } from 'react-native';
import { act, render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AppointmentsScreen from '../appointments';

const mockList = jest.fn();
jest.mock('@/services/client', () => ({ clientBookingsService: { list: (params: unknown) => mockList(params) } }));
jest.mock('@/hooks/queries', () => jest.requireActual('@/hooks/queries/useClientBookings'));
jest.mock('react-native-reanimated', () => ({ __esModule: true, default: { View: require('react-native').View } }));
jest.mock('expo-router', () => ({ useRouter: () => ({}) }));
jest.mock('@/hooks/useTabScrollRef', () => ({ useTabScrollRef: () => null }));
jest.mock('@/theme/sawaa/useTabBarInset', () => ({ useTabBarInset: () => 0 }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('@/theme/sawaa', () => ({ ...jest.requireActual('@/theme/sawaa/tokens'), AquaBackground: require('react-native').View }));
jest.mock('@/theme/sawaa/useSawaaColors', () => ({ useSawaaColors: () => jest.requireActual('@/theme/sawaa/tokens').getSawaaColors('light') }));
jest.mock('@/hooks/useDir', () => ({ useDir: () => ({ locale: 'en', row: 'row', textAlign: 'left' }) }));
jest.mock('@/hooks/useA11y', () => ({ useReduceMotion: () => true }));
jest.mock('@/theme/fonts', () => ({ getFontName: () => 'System' }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/components/ui/Chip', () => ({ Chip: () => null }));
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
