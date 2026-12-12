import { useQuery } from '@tanstack/react-query';

import { publicEmployeesService } from '@/services/client/employees';
import type { BookingType, DeliveryType } from '@/types/booking-enums';

import { therapistKeys } from './useTherapists';

interface SlotsParams {
  employeeId?: string;
  branchId?: string;
  date?: string;
  durationMins?: number;
  serviceId?: string;
  durationOptionId?: string;
  deliveryType?: DeliveryType;
  /** Appointment/category type only. Never use for delivery channel. */
  bookingType?: BookingType;
}

type SlotsResponse = Array<{ startTime: string; endTime: string }>;

export function slotsQuery(params: SlotsParams, options: { enabled?: boolean } = {}) {
  const enabled = options.enabled !== false && Boolean(params.employeeId && params.branchId && params.date);
  return {
    meta: { silentError: true },
    queryKey: therapistKeys.slots(params as Record<string, unknown>),
    queryFn: () =>
      publicEmployeesService.getSlots({
        employeeId: params.employeeId as string,
        branchId: params.branchId as string,
        date: params.date as string,
        durationMins: params.durationMins,
        serviceId: params.serviceId,
        durationOptionId: params.durationOptionId,
        deliveryType: params.deliveryType,
        bookingType: params.bookingType,
      }),
    enabled,
  };
}

export function useSlots(params: SlotsParams, options: { enabled?: boolean } = {}) {
  return useQuery<SlotsResponse>(slotsQuery(params, options));
}
