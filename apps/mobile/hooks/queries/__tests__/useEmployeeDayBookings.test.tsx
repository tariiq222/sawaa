import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockGetAll = jest.fn();
jest.mock('@/services/employee/bookings', () => ({
  employeeBookingsService: { getAll: (...args: unknown[]) => mockGetAll(...args) },
}));

import { useEmployeeDayBookings } from '../useEmployeeDayBookings';
import type { Booking } from '@/types/models';

const DATE = '2026-09-25';

function booking(id: string, startTime: string, status: 'confirmed' | 'pending' = 'confirmed') {
  return { id, date: DATE, startTime, status } as unknown as Booking;
}

function page(items: Booking[], hasNextPage: boolean) {
  return { success: true as const, data: { items, meta: { hasNextPage } } };
}

// gcTime: 0 keeps react-query's garbage-collection timer from holding the jest
// process open after the suite finishes.
function createWrapper(client = new QueryClient({
  defaultOptions: { queries: { retry: false, gcTime: 0 } },
})) {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

afterEach(() => {
  jest.clearAllTimers();
});

describe('useEmployeeDayBookings', () => {
  beforeEach(() => {
    mockGetAll.mockReset();
  });

  it('queries both active statuses for the selected day and sorts by start time', async () => {
    mockGetAll.mockImplementation(async ({ status }: { status: string }) =>
      status === 'confirmed'
        ? page([booking('b-2', '14:00'), booking('b-1', '09:00')], false)
        : page([booking('b-3', '11:00', 'pending')], false));

    const { result } = renderHook(() => useEmployeeDayBookings(DATE), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.map((b) => b.id)).toEqual(['b-1', 'b-3', 'b-2']);
    expect(mockGetAll).toHaveBeenCalledWith({
      status: 'confirmed', fromDate: DATE, toDate: DATE, page: 1,
    });
    expect(mockGetAll).toHaveBeenCalledWith({
      status: 'pending', fromDate: DATE, toDate: DATE, page: 1,
    });
  });

  it('follows pagination until the day is exhausted', async () => {
    mockGetAll.mockImplementation(async ({ status, page: pageNumber }: { status: string; page: number }) => {
      if (status !== 'confirmed') return page([], false);
      return pageNumber === 1
        ? page([booking('b-1', '09:00')], true)
        : page([booking('b-2', '10:00')], false);
    });

    const { result } = renderHook(() => useEmployeeDayBookings(DATE), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.map((b) => b.id)).toEqual(['b-1', 'b-2']);
    expect(mockGetAll).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'confirmed', page: 2 }),
    );
  });

  it('surfaces a load failure instead of reporting an empty day', async () => {
    mockGetAll.mockRejectedValue(new Error('network down'));

    const { result } = renderHook(() => useEmployeeDayBookings(DATE), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
    expect(result.current.isSuccess).toBe(false);
  });
});


describe('independent status progress and selected date', () => {
  beforeEach(() => { mockGetAll.mockReset(); });

  it('shows a fully paginated ready status while the other status is pending', async () => {
    let resolvePending!: (value: ReturnType<typeof page>) => void;
    mockGetAll.mockImplementation(({ status, page: number }: { status: string; page: number }) => {
      if (status === 'pending') return new Promise((resolve) => { resolvePending = resolve; });
      return Promise.resolve(number === 1
        ? page([booking('confirmed-1', '09:00')], true)
        : page([booking('confirmed-2', '10:00')], false));
    });
    const { result } = renderHook(() => useEmployeeDayBookings(DATE), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.data?.map((b) => b.id)).toEqual(['confirmed-1', 'confirmed-2']));
    expect(result.current.isPartialLoading).toBe(true);
    expect(result.current.isSuccess).toBe(false);
    await act(async () => { resolvePending(page([booking('pending-1', '11:00', 'pending')], false)); });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.map((b) => b.id)).toEqual(['confirmed-1', 'confirmed-2', 'pending-1']);
  });

  it.each([401, 403])('hides all day data when either status read rejects the session or scope (%s)', async (statusCode) => {
    mockGetAll.mockImplementation(async ({ status }: { status: string }) => {
      if (status === 'pending') throw Object.assign(new Error('forbidden'), { response: { status: statusCode } });
      return page([booking('confirmed-1', '09:00')], false);
    });
    const { result } = renderHook(() => useEmployeeDayBookings(DATE), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.hasReadyData).toBe(false);
    expect(result.current.data).toBeUndefined();
  });

  it('keeps a rejected scope hidden throughout retry until the denied status succeeds', async () => {
    mockGetAll.mockImplementation(async ({ status }: { status: string }) => {
      if (status === 'pending') throw Object.assign(new Error('forbidden'), { response: { status: 403 } });
      return page([booking('confirmed-1', '09:00')], false);
    });
    const { result } = renderHook(() => useEmployeeDayBookings(DATE), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isError).toBe(true));
    let resolveRetry!: (value: ReturnType<typeof page>) => void;
    mockGetAll.mockImplementation(() => new Promise((resolve) => { resolveRetry = resolve; }));
    act(() => { void result.current.refetch(); });
    await waitFor(() => expect(result.current.isPartialLoading).toBe(true));
    expect(result.current.data).toBeUndefined();
    await act(async () => { resolveRetry(page([], false)); });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.map((b) => b.id)).toEqual(['confirmed-1']);
  });

  it('keeps a cached scope denial hidden when reopening the selected day', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
    function Wrapper({ children }: { children: React.ReactNode }) {
      return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
    }
    mockGetAll.mockImplementation(async ({ status }: { status: string }) => {
      if (status === 'pending') throw Object.assign(new Error('forbidden'), { response: { status: 403 } });
      return page([booking('confirmed-1', '09:00')], false);
    });
    const initial = renderHook(() => useEmployeeDayBookings(DATE), { wrapper: Wrapper });
    await waitFor(() => expect(initial.result.current.isError).toBe(true));
    initial.unmount();
    let resolvePending!: (value: ReturnType<typeof page>) => void;
    mockGetAll.mockImplementation(({ status }: { status: string }) => status === 'pending'
      ? new Promise((resolve) => { resolvePending = resolve; })
      : Promise.resolve(page([booking('confirmed-1', '09:00')], false)));
    const reopened = renderHook(() => useEmployeeDayBookings(DATE), { wrapper: Wrapper });
    expect(reopened.result.current.data).toBeUndefined();
    await act(async () => { resolvePending(page([], false)); });
    await waitFor(() => expect(reopened.result.current.isSuccess).toBe(true));
    expect(reopened.result.current.data?.map((b) => b.id)).toEqual(['confirmed-1']);
    queryClient.clear();
  });

  it('retains the ready status and retries only the failed status', async () => {
    mockGetAll.mockImplementation(async ({ status }: { status: string }) => {
      if (status === 'pending') throw new Error('offline');
      return page([booking('confirmed-1', '09:00')], false);
    });
    const { result } = renderHook(() => useEmployeeDayBookings(DATE), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data?.map((b) => b.id)).toEqual(['confirmed-1']);
    mockGetAll.mockClear();
    mockGetAll.mockResolvedValue(page([booking('pending-1', '11:00', 'pending')], false));
    await act(async () => { await result.current.refetch(); });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockGetAll).toHaveBeenCalledTimes(1);
    expect(mockGetAll).toHaveBeenCalledWith(expect.objectContaining({ status: 'pending' }));
    expect(result.current.data).toHaveLength(2);
  });

  it('clears a fully loaded prior day immediately when selecting an uncached day', async () => {
    mockGetAll.mockResolvedValue(page([booking('old-day', '09:00')], false));
    const { result, rerender } = renderHook(({ date }: { date: string }) => useEmployeeDayBookings(date), {
      initialProps: { date: DATE }, wrapper: createWrapper(),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    mockGetAll.mockImplementation(() => new Promise(() => undefined));
    rerender({ date: '2026-09-26' });
    expect(result.current.data).toBeUndefined();
    expect(result.current.isLoading).toBe(true);
  });

  it('does not display the previous day or let its delayed response replace the selected day', async () => {
    const nextDate = '2026-09-26';
    let resolvePrevious!: (value: ReturnType<typeof page>) => void;
    mockGetAll.mockImplementation(({ status, fromDate }: { status: string; fromDate: string }) => {
      if (fromDate === DATE && status === 'pending') return new Promise((resolve) => { resolvePrevious = resolve; });
      if (fromDate === DATE) return Promise.resolve(page([booking('old-day', '09:00')], false));
      return new Promise(() => undefined);
    });
    const { result, rerender } = renderHook(({ date }: { date: string }) => useEmployeeDayBookings(date), {
      initialProps: { date: DATE }, wrapper: createWrapper(),
    });
    await waitFor(() => expect(result.current.data?.[0]?.id).toBe('old-day'));
    rerender({ date: nextDate });
    expect(result.current.data).toBeUndefined();
    expect(result.current.isLoading).toBe(true);
    await act(async () => { resolvePrevious(page([booking('old-pending', '11:00', 'pending')], false)); });
    expect(result.current.data).toBeUndefined();
  });
});


describe('automatic retries and bookings moving between statuses', () => {
  beforeEach(() => { mockGetAll.mockReset(); });
  function retrySetup() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: 1, retryDelay: 0, gcTime: 0 } } });
    return { client, wrapper: createWrapper(client) };
  }

  it.each([401, 403])('hides ready sibling throughout a first-read automatic scope retry (%s)', async (statusCode) => {
    let pendingCalls = 0;
    let resolveRetry!: (value: ReturnType<typeof page>) => void;
    mockGetAll.mockImplementation(({ status }: { status: string }) => {
      if (status === 'confirmed') return Promise.resolve(page([booking('confirmed-1', '09:00')], false));
      if (++pendingCalls === 1) return Promise.reject(Object.assign(new Error('denied'), { response: { status: statusCode } }));
      return new Promise((resolve) => { resolveRetry = resolve; });
    });
    const { result } = renderHook(() => useEmployeeDayBookings(DATE), { wrapper: retrySetup().wrapper });
    await waitFor(() => expect(pendingCalls).toBe(2));
    expect(result.current.data).toBeUndefined();
    expect(result.current.hasReadyData).toBe(false);
    expect(result.current.isPartialLoading).toBe(true);
    await act(async () => { resolveRetry(page([], false)); });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.map((item) => item.id)).toEqual(['confirmed-1']);
  });

  it.each(['refresh', 'reopen'] as const)('hides cached data during automatic scope retry on %s', async (mode) => {
    const setup = retrySetup();
    mockGetAll.mockImplementation(async ({ status }: { status: 'confirmed' | 'pending' }) =>
      page([booking(status, status === 'confirmed' ? '09:00' : '10:00', status)], false));
    const initial = renderHook(() => useEmployeeDayBookings(DATE), { wrapper: setup.wrapper });
    await waitFor(() => expect(initial.result.current.isSuccess).toBe(true));
    let pendingCalls = 0;
    let resolveRetry!: (value: ReturnType<typeof page>) => void;
    mockGetAll.mockImplementation(({ status }: { status: string }) => {
      if (status === 'confirmed') return Promise.resolve(page([booking('confirmed', '09:00')], false));
      if (++pendingCalls === 1) return Promise.reject(Object.assign(new Error('denied'), { response: { status: 403 } }));
      return new Promise((resolve) => { resolveRetry = resolve; });
    });
    act(() => { void initial.result.current.refetch(); });
    await waitFor(() => expect(pendingCalls).toBe(2));
    if (mode === 'reopen') initial.unmount();
    const active = mode === 'reopen'
      ? renderHook(() => useEmployeeDayBookings(DATE), { wrapper: setup.wrapper }) : initial;
    expect(active.result.current.data).toBeUndefined();
    expect(active.result.current.hasReadyData).toBe(false);
    expect(active.result.current.isSuccess).toBe(false);
    expect(active.result.current.isPartialLoading).toBe(true);
    await act(async () => { resolveRetry(page([], false)); });
    await waitFor(() => expect(active.result.current.isSuccess).toBe(true));
    expect(active.result.current.data?.map((item) => item.id)).toEqual(['confirmed']);
  });

  it.each(['confirmed', 'pending'] as const)('prefers one confirmed booking when %s responds first across an in-flight status change', async (firstStatus) => {
    let resolveOther!: (value: ReturnType<typeof page>) => void;
    mockGetAll.mockImplementation(({ status }: { status: 'confirmed' | 'pending' }) => status === firstStatus
      ? Promise.resolve(page([booking('moving-id', '09:00', status)], false))
      : new Promise((resolve) => { resolveOther = resolve; }));
    const { result } = renderHook(() => useEmployeeDayBookings(DATE), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.data).toHaveLength(1));
    const otherStatus = firstStatus === 'confirmed' ? 'pending' : 'confirmed';
    await act(async () => { resolveOther(page([booking('moving-id', '09:00', otherStatus)], false)); });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toHaveLength(1);
    expect(result.current.data?.[0].status).toBe('confirmed');
  });
});
