import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useTherapist } from '../useTherapist';
import { therapistKeys } from '../useTherapists';
import { catalogKeys } from '../useCatalogDepartments';
import { useBookingOptions } from '../useBookingOptions';
import { usePublicBranches } from '../usePublicBranches';

const mockProfile = jest.fn();
const mockQuote = jest.fn();
const mockBranches = jest.fn();
jest.mock('@/services/client', () => ({ publicEmployeesService: { getByKey: (key: string) => mockProfile(key) } }));
jest.mock('@/features/booking/booking-options', () => ({ getPractitionerBookingOptions: (...args: string[]) => mockQuote(...args) }));
jest.mock('@/services/client/branches', () => ({ publicBranchesService: { list: () => mockBranches() } }));

const person = { id: 'person', slug: 'profile', isBookable: true, serviceIds: ['direct'] };
const catalog = {
  categories: [{ id: 'clinic', nameAr: 'Clinic', kind: 'CLINIC', bookingMode: 'DIRECT', isActive: true }],
  services: [{ id: 'direct', categoryId: 'clinic', isActive: true, isHidden: true }],
};
let client: QueryClient;
function wrapper({ children }: React.PropsWithChildren) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
beforeEach(() => {
  jest.clearAllMocks();
  client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60000, gcTime: Infinity } } });
  client.setQueryData(therapistKeys.lists(), [person]);
  client.setQueryData(catalogKeys.all, catalog);
  mockProfile.mockImplementation(() => new Promise(() => {}));
  mockQuote.mockResolvedValue({ options: [] });
  mockBranches.mockResolvedValue([{ id: 'main', isMain: true }]);
});
afterEach(() => client.clear());

it('starts the known quote and branch with the profile and shares both reads with the timetable', async () => {
  let finish!: (value: typeof person) => void;
  mockProfile.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  const { result } = renderHook(() => useTherapist('profile', { clinicId: 'clinic' }), { wrapper });
  await waitFor(() => expect(mockQuote).toHaveBeenCalledWith('direct', 'person'));
  expect(mockBranches).toHaveBeenCalledTimes(1);
  expect(result.current.data).toBeUndefined();
  await act(async () => finish(person));
  await waitFor(() => expect(result.current.data?.id).toBe('person'));
  const reads = renderHook(() => [useBookingOptions('direct', 'person'), usePublicBranches()], { wrapper });
  await waitFor(() => expect(reads.result.current.every(q => q.isSuccess)).toBe(true));
  expect(mockQuote).toHaveBeenCalledTimes(1);
  expect(mockBranches).toHaveBeenCalledTimes(1);
});

it('never broadens a stale clinic or service link or guesses between multiple services', () => {
  renderHook(() => useTherapist('profile', { clinicId: 'missing' }), { wrapper });
  renderHook(() => useTherapist('profile', { serviceId: 'missing' }), { wrapper });
  client.setQueryData(catalogKeys.all, { categories: [{ id: 'services', bookingMode: 'SERVICES' }],
    services: ['first','second'].map(id => ({ id, categoryId: 'services', isActive: true, isHidden: false })) });
  client.setQueryData(therapistKeys.lists(), [{ ...person, serviceIds: ['first', 'second'] }]);
  renderHook(() => useTherapist('person'), { wrapper });
  expect(mockQuote).not.toHaveBeenCalled();
  expect(mockBranches).not.toHaveBeenCalled();
});

it('respects an explicit branch without requesting the branch list', async () => {
  renderHook(() => useTherapist('person', { branchId: 'specific' }), { wrapper });
  await waitFor(() => expect(mockQuote).toHaveBeenCalledWith('direct', 'person'));
  expect(mockBranches).not.toHaveBeenCalled();
});
