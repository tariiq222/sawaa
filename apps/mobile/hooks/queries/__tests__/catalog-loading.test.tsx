import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
const mockGet = jest.fn();
jest.mock('@/services/api', () => ({ __esModule: true, default: { get: (...args: unknown[]) => mockGet(...args) } }));
import { useClinics } from '../useClinics';
import { catalogKeys, useCatalogDepartments, usePublicCatalog } from '../useCatalogDepartments';
import { therapistKeys, useTherapists } from '../useTherapists';
import type { PublicCatalogRaw } from '@/services/client/catalog';
import type { PublicEmployeeItem } from '@/services/client/employees';

const catalog: PublicCatalogRaw = {
  departments: [],
  categories: [{ id: 'clinic', departmentId: null, nameAr: 'عيادة', nameEn: 'Clinic', sortOrder: 0, kind: 'CLINIC', bookingMode: 'DIRECT' }],
  services: [{ id: 'hidden', categoryId: 'clinic', nameAr: 'داخلية', nameEn: 'Internal', price: 0, currency: 'SAR', imageUrl: null, isHidden: true }],
};
const person: PublicEmployeeItem = {
  id: 'person', slug: 'sara', nameAr: 'سارة', nameEn: 'Sara', title: null, specialty: null, specialtyAr: null,
  publicBioAr: null, publicBioEn: null, publicImageUrl: null, gender: null, employmentType: 'FULL_TIME',
  serviceIds: ['hidden'], isBookable: true, minServicePrice: null, isAvailableToday: false,
};
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}
const clients: QueryClient[] = [];
function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: 60_000 } } });
  clients.push(client);
  return { client, wrapper: ({ children }: React.PropsWithChildren) => <QueryClientProvider client={client}>{children}</QueryClientProvider> };
}
beforeEach(() => {
  jest.clearAllMocks();
  mockGet.mockImplementation((path: string) => Promise.resolve({ data: path === '/public/services' ? catalog : [person] }));
});
afterEach(() => clients.splice(0).forEach(client => client.clear()));

it('shares in-flight catalog and practitioners with clinic and mapped catalog consumers', async () => {
  const people = deferred<{ data: PublicEmployeeItem[] }>();
  mockGet.mockImplementation((path: string) => path === '/public/services' ? Promise.resolve({ data: catalog }) : people.promise);
  const { result } = renderHook(() => ({ clinics: useClinics(), catalog: usePublicCatalog(), departments: useCatalogDepartments(), people: useTherapists() }), setup());
  await waitFor(() => expect(result.current.catalog.isSuccess).toBe(true));
  expect(result.current.clinics.data).toBeUndefined();
  expect(result.current.clinics.isLoading).toBe(true);
  await act(async () => people.resolve({ data: [person, { ...person, id: 'disabled', isBookable: false }] }));
  await waitFor(() => expect(result.current.clinics.isSuccess).toBe(true));
  expect(result.current.clinics.data).toEqual([expect.objectContaining({ id: 'clinic', therapistCount: 1, directServiceId: 'hidden', serviceCount: 0 })]);
  expect(result.current.people.data?.map(row => row.id)).toEqual(['person']);
  expect(result.current.departments.data).toEqual([]);
  expect(mockGet.mock.calls.map(([path]) => path).sort()).toEqual(['/public/employees', '/public/services']);
  expect(mockGet).toHaveBeenCalledWith('/public/services', { params: { includeDirectClinics: true } });
  expect(mockGet).toHaveBeenCalledWith('/public/employees', { params: { includeDirectClinics: true } });
});

it('updates the clinic projection when the shared catalog is invalidated', async () => {
  const { client, wrapper } = setup();
  const { result } = renderHook(() => ({ clinics: useClinics(), catalog: usePublicCatalog() }), { wrapper });
  await waitFor(() => expect(result.current.clinics.isSuccess).toBe(true));
  mockGet.mockImplementation((path: string) => Promise.resolve({ data: path === '/public/services' ? { ...catalog, categories: [{ ...catalog.categories[0], nameEn: 'Updated clinic' }] } : [person] }));
  await act(async () => { await client.invalidateQueries({ queryKey: catalogKeys.all }); });
  await waitFor(() => expect(result.current.clinics.data?.[0].nameEn).toBe('Updated clinic'));
  expect(mockGet.mock.calls.filter(([path]) => path === '/public/employees')).toHaveLength(1);
});

it('removes clinics when shared practitioner eligibility is invalidated', async () => {
  const { client, wrapper } = setup();
  const { result } = renderHook(() => ({ clinics: useClinics(), people: useTherapists() }), { wrapper });
  await waitFor(() => expect(result.current.clinics.data).toHaveLength(1));
  mockGet.mockImplementation((path: string) => Promise.resolve({ data: path === '/public/services' ? catalog : [{ ...person, isBookable: false }] }));
  await act(async () => { await client.invalidateQueries({ queryKey: therapistKeys.lists() }); });
  await waitFor(() => expect(result.current.clinics.data).toEqual([]));
});

it('reports the failed dependency and retries it without repeating the successful request', async () => {
  mockGet.mockImplementation((path: string) => path === '/public/services' ? Promise.reject(new Error('catalog unavailable')) : Promise.resolve({ data: [person] }));
  const { result } = renderHook(() => useClinics(), setup());
  await waitFor(() => expect(result.current.isError).toBe(true));
  expect(result.current.isSuccess).toBe(false);
  expect(result.current.data).toBeUndefined();
  mockGet.mockImplementation((path: string) => Promise.resolve({ data: path === '/public/services' ? catalog : [person] }));
  await act(async () => { await result.current.refetch(); });
  await waitFor(() => expect(result.current.data?.[0].id).toBe('clinic'));
  expect(mockGet.mock.calls.filter(([path]) => path === '/public/employees')).toHaveLength(1);
  expect(mockGet.mock.calls.filter(([path]) => path === '/public/services')).toHaveLength(2);
});

it('does not start catalog requests when clinic context is disabled', async () => {
  const { result } = renderHook(() => useClinics(false), setup());
  await act(async () => { await Promise.resolve(); });
  expect(mockGet).not.toHaveBeenCalled();
  expect(result.current.isLoading).toBe(false);
  expect(result.current.isSuccess).toBe(false);
});
