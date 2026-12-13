import { useQueries, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { employeeBookingsService } from '@/services/employee/bookings';
import type { Booking, BookingStatus } from '@/types/models';

export const employeeDayBookingsKeys = {
  all: ['employee', 'bookings', 'day'] as const,
  byDate: (date: string) => [...employeeDayBookingsKeys.all, date] as const,
};

const DEFAULT_STATUSES: BookingStatus[] = ['confirmed', 'pending'];

async function getAllBookingsForDay(status: BookingStatus, date: string) {
  const bookings: Booking[] = [];
  let page = 1;

  while (true) {
    const response = await employeeBookingsService.getAll({
      status,
      fromDate: date,
      toDate: date,
      page,
    });
    bookings.push(...(response.data?.items ?? []));
    if (!response.data?.meta.hasNextPage) return bookings;
    page += 1;
  }
}

export function useEmployeeDayBookings(date: string) {
  const queryClient = useQueryClient();
  const [scopeRejections, setScopeRejections] = useState<readonly string[]>([]);
  const queries = useQueries({
    queries: DEFAULT_STATUSES.map((status) => ({
      queryKey: [...employeeDayBookingsKeys.byDate(date), status],
      // Each status becomes visible only after all of its pages are read.
      queryFn: () => getAllBookingsForDay(status, date),
      enabled: !!date,
    })),
  });
  // A failed refresh must not expose that status's stale cached bookings. A
  // separate, successfully read status can still be used for the selected day.
  // TanStack clears the transient error when a first-read retry starts. Keep a
  // scope denial until that status succeeds, including while retry is pending.
  const nextRejections = new Set(scopeRejections);
  queries.forEach((query, index) => {
    const key = `${date}:${DEFAULT_STATUSES[index]}`;
    // An optimistic mount result may already be pending before its cached
    // denial is cleared by the new fetch. Capture that denial as well.
    const cached = queryClient.getQueryState([
      ...employeeDayBookingsKeys.byDate(date), DEFAULT_STATUSES[index],
    ]);
    // The first failure of an automatic retry is a failureReason while error
    // stays null. Cached queries can also remain isSuccess during that retry.
    const rejected = [query.error, query.failureReason, cached?.error, cached?.fetchFailureReason]
      .some((error) => {
        const status = (error as { response?: { status?: number } } | null)?.response?.status;
        return status === 401 || status === 403;
      });
    if (rejected) nextRejections.add(key);
    else if (query.isSuccess && !query.isFetching) nextRejections.delete(key);
  });
  if (nextRejections.size !== scopeRejections.length || scopeRejections.some((key) => !nextRejections.has(key))) {
    setScopeRejections([...nextRejections]);
  }
  const scopeRejected = DEFAULT_STATUSES.some((status) => nextRejections.has(`${date}:${status}`));
  const ready = scopeRejected ? [] : queries.filter((query) => query.isSuccess);
  const hasReadyData = ready.length > 0;
  const isPartialLoading = queries.some((query) => query.isPending || (scopeRejected && query.isFetching));
  const isError = queries.some((query) => query.isError);
  const uniqueBookings = new Map<string, Booking>();
  ready.flatMap((query) => query.data ?? []).forEach((booking) => {
    const previous = uniqueBookings.get(booking.id);
    // Status-filtered requests can overlap when a booking is confirmed while
    // the other request is in flight. Render its confirmed version once.
    if (!previous || (booking.status === 'confirmed' && previous.status !== 'confirmed')) {
      uniqueBookings.set(booking.id, booking);
    }
  });
  const data = hasReadyData ? [...uniqueBookings.values()].sort((a, b) => {
    const left = a.scheduledAt ?? `${a.date}T${a.startTime}:00+03:00`;
    const right = b.scheduledAt ?? `${b.date}T${b.startTime}:00+03:00`;
    return Date.parse(left) - Date.parse(right);
  }) : undefined;

  return {
    data,
    hasReadyData,
    isLoading: !hasReadyData && isPartialLoading && !isError,
    isPartialLoading,
    isError,
    isSuccess: !scopeRejected && queries.every((query) => query.isSuccess),
    refetch: () => Promise.all(
      queries.filter((query) => !isError || query.isError).map((query) => query.refetch()),
    ),
  };
}
