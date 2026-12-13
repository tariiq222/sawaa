import { useEffect, useState } from 'react';
import { useQueries } from '@tanstack/react-query';

import { availableDaysQuery } from '@/hooks/queries/useAvailableDays';
import { useBookingOptions } from '@/hooks/queries/useBookingOptions';
import { usePublicBranches } from '@/hooks/queries/usePublicBranches';
import { slotsQuery } from '@/hooks/queries/useSlots';
import { APPOINTMENT_TIME_ZONE } from '@/lib/session-format';
import { toMobileDeliveryType, type PractitionerBookingOption } from './booking-options';

type DeliveryFilter = 'ALL' | PractitionerBookingOption['deliveryType'];

export interface AppointmentContext {
  employeeId: string;
  serviceId: string;
  branchId?: string;
}

function todayInRiyadh() {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: APPOINTMENT_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  return ['year', 'month', 'day'].map(type => parts.find(part => part.type === type)?.value).join('-');
}

/** One calendar across all quoted options. A slot always belongs to its exact delivery and duration. */
export function useAppointmentTimes({ employeeId, serviceId, branchId: explicit }: AppointmentContext) {
  const prices = useBookingOptions(serviceId, employeeId);
  const branches = usePublicBranches(!explicit);
  const branchId = explicit ?? (branches.data?.find(b => b.isMain) ?? branches.data?.[0])?.id;
  const [startDate] = useState(todayInRiyadh);
  const [choice, setChoice] = useState<{ scope: string; date: string }>();
  const [empty, setEmpty] = useState<{ revision: string; dates: string[] }>();
  const missingBranch = !explicit && (branches.isError || (branches.isSuccess && !branchId));
  const failed = !employeeId || !serviceId || prices.isError || missingBranch;
  const enabledOptions = failed ? [] : (prices.data?.options ?? []).filter(option =>
    !prices.data?.disabledDeliveryTypes?.includes(option.deliveryType));
  const context = JSON.stringify([employeeId, serviceId, branchId, startDate]);
  const [selection, setSelection] = useState<{ context: string; mode: DeliveryFilter }>();
  const canFilterDelivery = new Set(enabledOptions.map(option => option.deliveryType)).size > 1;
  const deliveryFilter = canFilterDelivery && selection?.context === context ? selection.mode : 'ALL';
  const options = enabledOptions.filter(option => deliveryFilter === 'ALL' || option.deliveryType === deliveryFilter);
  const scope = JSON.stringify([context, deliveryFilter]);
  useEffect(() => {
    if (selection && (!canFilterDelivery || selection.context !== context)) setSelection(undefined);
  }, [canFilterDelivery, context, selection]);
  const requests = options.map(option => ({
    employeeId, branchId, serviceId, durationOptionId: option.durationOptionId,
    durationMins: option.durationMins, deliveryType: toMobileDeliveryType(option.deliveryType),
  }));
  const calendars = useQueries({
    queries: requests.map(params => availableDaysQuery({ ...params, startDate, days: 30 })),
  });
  const revision = JSON.stringify([scope, requests, calendars.map(q => q.dataUpdatedAt)]);
  const advertised = calendars.map(q => q.isError ? [] : (q.data ?? []).filter(d => d.hasSlots).map(d => d.date));
  const dates = [...new Set(advertised.flat())].sort()
    .filter(date => empty?.revision !== revision || !empty.dates.includes(date));
  const date = choice?.scope === scope && dates.includes(choice.date) ? choice.date : dates[0];
  const active = requests.flatMap((params, i) => date && advertised[i].includes(date)
    ? [{ params, option: options[i] }] : []);
  const times = useQueries({
    queries: active.map(({ params }) => ({
      ...slotsQuery({ ...params, date }),
      // A cached empty result must not hide a day that has reopened.
      refetchOnMount: 'always' as const,
    })),
  });
  const daysPending = calendars.some(q => q.isPending);
  // A slower delivery mode must not hide dates already returned for another.
  const loading = !failed && (prices.isPending || (!explicit && branches.isPending) ||
    (daysPending && !date));
  const daysFailed = calendars.some(q => q.isError);
  // A failed calendar has its own retry. Only the options that actually
  // advertised this day can establish whether all its slots have filled.
  const filled = !loading && !daysPending && times.length > 0 &&
    times.every(q => q.isSuccess && !q.isFetching && q.isFetchedAfterMount && q.data.length === 0);
  useEffect(() => {
    if (!date || !filled) return;
    setEmpty(prev => ({ revision, dates: [...(prev?.revision === revision ? prev.dates : []), date] }));
  }, [date, filled, revision]);

  const refreshing = prices.isFetching || (!explicit && branches.isFetching);
  const groups = active.map(({ option }, index) => {
    const q = times[index];
    const pending = refreshing || q.isFetching || q.isPending;
    return {
      option,
      loading: pending,
      failed: q.isError,
      slots: q.isSuccess && !pending ? q.data : [],
      retry: () => { void q.refetch(); },
    };
  });
  function retry() {
    if (missingBranch) void branches.refetch();
    if (prices.isError) void prices.refetch();
    calendars.filter(q => q.isError).forEach(q => { void q.refetch(); });
  }

  return {
    dates, date, groups, branchId, loading, failed, daysFailed, daysPending, retry,
    showPrice: prices.data?.showPrice !== false,
    showDuration: prices.data?.showDuration !== false,
    noOptions: !options.length, canFilterDelivery, deliveryFilter,
    selectDelivery: (mode: DeliveryFilter) => {
      if (mode === deliveryFilter || !canFilterDelivery) return;
      setSelection({ context, mode });
      setChoice(undefined);
    },
    chooseDay: (next: string) => { if (dates.includes(next)) setChoice({ scope, date: next }); },
  };
}
