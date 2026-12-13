import React from 'react';
import { act, render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockGet = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('@/services/native-session-state', () => ({ getSessionEpoch: () => 0, isSessionCurrent: () => true }));
jest.mock('@/services/api', () => ({ __esModule: true, default: { get: (...args: unknown[]) => mockGet(...args) } }));
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-router', () => ({ useIsFocused: () => false, useLocalSearchParams: () => mockParams, useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true }) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/hooks/use-redux', () => ({ useAppSelector: () => false }));
jest.mock('@/hooks/useDir', () => ({ useDir: () => ({ isRTL: false, row: 'row', textAlign: 'left', locale: 'en' }) }));
jest.mock('@/theme/fonts', () => ({ getFontName: () => 'System' }));
jest.mock('@/theme/sawaa', () => ({ AquaBackground: ({ children }: React.PropsWithChildren) => <>{children}</> }));
jest.mock('@/theme/useTheme', () => ({ useTheme: () => ({ scheme: 'light' }) }));
jest.mock('@/theme/components/Glass', () => ({ Glass: ({ children }: React.PropsWithChildren) => <>{children}</> }));
jest.mock('@/hooks/queries', () => ({
  ...jest.requireActual('@/hooks/queries/useClinics'),
  ...jest.requireActual('@/hooks/queries/useTherapists'),
  ...jest.requireActual('@/hooks/queries/useTherapist'),
  ...jest.requireActual('@/hooks/queries/useCatalogDepartments'),
  ...jest.requireActual('@/hooks/queries/useGroupSessions'),
  ...jest.requireActual('@/hooks/queries/usePackages'),
  useServicePriceFloors: () => ({}),
}));
// These detail surfaces own their reads independently; this test catches extra reads in their route wrapper.
jest.mock('@/components/features/groups/GroupDetailsStep', () => ({ GroupDetailsStep: () => null }));
jest.mock('@/components/features/packages/PackageDetailsStep', () => ({ PackageDetailsStep: () => null }));
jest.mock('@/components/features/directory/TherapistProfileView', () => ({ TherapistProfileView: () => null }));
import PublicListScreen from '../public-list/[kind]';
import PublicDetailScreen from '../public-detail/[kind]/[id]';
import { useDirectoryContent } from '@/hooks/queries/useDirectoryContent';
import { renderHook } from '@testing-library/react-native';

const catalog = { departments: [], categories: [{ id: 'clinic', departmentId: null, nameAr: 'عيادة', nameEn: 'Clinic', kind: 'CLINIC', bookingMode: 'SERVICES', sortOrder: 0 }],
  services: [{ id: 'service', categoryId: 'clinic', nameAr: 'خدمة', nameEn: 'Service', price: 100, currency: 'SAR', imageUrl: null }] };
const person = { id: 'person', slug: 'sara', nameAr: 'سارة', nameEn: 'Sara', title: null, specialty: null, specialtyAr: null,
  publicBioAr: null, publicBioEn: null, publicImageUrl: null, gender: null, employmentType: 'FULL_TIME',
  serviceIds: ['service'], isBookable: true, minServicePrice: null, isAvailableToday: false };
const clients: QueryClient[] = [];
function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: 60_000 } } });
  clients.push(client);
  return { wrapper: ({ children }: React.PropsWithChildren) => <QueryClientProvider client={client}>{children}</QueryClientProvider> };
}
beforeEach(() => {
  jest.clearAllMocks();
  mockGet.mockImplementation((path: string) => Promise.resolve({ data: path === '/public/services' ? catalog : path === '/public/employees' ? [person] : path === '/public/employees/sara' ? person : [] }));
});
afterEach(() => clients.splice(0).forEach(client => client.clear()));

it.each([
  [{ kind: 'clinics' }, ['/public/employees', '/public/services']],
  [{ kind: 'therapists' }, ['/public/employees']],
  [{ kind: 'therapists', clinicId: 'clinic' }, ['/public/employees', '/public/services']],
  [{ kind: 'packages' }, ['/public/package-families']],
  [{ kind: 'programs' }, ['/public/programs']],
  [{ kind: 'unknown' }, []],
] as [Record<string, string>, string[]][])('loads only the resources needed by public list %j', async (params, paths) => {
  mockParams = params;
  const view = render(<PublicListScreen />, setup());
  await act(async () => { await Promise.resolve(); });
  await waitFor(() => expect(mockGet.mock.calls.map(([path]) => path).sort()).toEqual(paths));
  if (params.kind === 'therapists') await waitFor(() => expect(view.getByText('Sara')).toBeTruthy());
});

it('keeps a scoped directory pending until the slow catalog validates its clinic', async () => {
  let finish!: (value: unknown) => void;
  const pending = new Promise(resolve => { finish = resolve; });
  mockParams = { kind: 'therapists', clinicId: 'clinic' };
  mockGet.mockImplementation((path: string) => path === '/public/services' ? pending : Promise.resolve({ data: [person] }));
  const view = render(<PublicListScreen />, setup());
  await act(async () => { await Promise.resolve(); });
  expect(view.queryByText('guest.empty')).toBeNull();
  expect(view.queryByText('Sara')).toBeNull();
  await act(async () => finish({ data: catalog }));
  await waitFor(() => expect(view.getByText('Sara')).toBeTruthy());
  expect(mockGet).toHaveBeenCalledTimes(2);
});

it.each([
  ['service', ['/public/employees', '/public/services']],
  ['therapist', ['/public/employees/sara', '/public/services']],
  ['package', []], ['program', []], ['unknown', []],
] as [string, string[]][])('does not load unrelated directories in a %s detail wrapper', async (kind, paths) => {
  mockParams = { kind, id: kind === 'therapist' ? 'sara' : 'service' };
  render(<PublicDetailScreen />, setup());
  await act(async () => { await Promise.resolve(); });
  await waitFor(() => expect(mockGet.mock.calls.map(([path]) => path).sort()).toEqual(paths));
});

it.each(['service', 'assessment'] as const)('service-only home search %s does not read or refresh package and program lists', async mode => {
  const { result } = renderHook(() => useDirectoryContent(mode), setup());
  await waitFor(() => expect(result.current.therapists.isSuccess).toBe(true));
  await act(async () => { await Promise.all(result.current.queries.map(query => query.refetch())); });
  expect(mockGet.mock.calls.every(([path]) => path === '/public/services' || path === '/public/employees')).toBe(true);
  expect(result.current.queries).toHaveLength(2);
});
