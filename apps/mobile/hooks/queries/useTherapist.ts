import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import {
  publicEmployeesService,
  type PublicEmployeeItem,
} from '@/services/client';

import { getProfileBookingServices } from '@/lib/clinic-profile';
import type { PublicCatalogRaw } from '@/services/client/catalog';
import { bookingOptionsQuery } from './useBookingOptions';
import { catalogKeys } from './useCatalogDepartments';
import { publicBranchesQuery } from './usePublicBranches';
import { therapistKeys } from './useTherapists';

interface ProfileScope {
  clinicId?: string;
  serviceId?: string;
  branchId?: string;
}

export function useTherapist(key: string | undefined, { clinicId, serviceId, branchId }: ProfileScope = {}) {
  const client = useQueryClient();
  const profile = useQuery<PublicEmployeeItem>({
    queryKey: key ? therapistKeys.detail(key) : therapistKeys.detail('__none__'),
    queryFn: () => publicEmployeesService.getByKey(key as string),
    enabled: Boolean(key),
  });

  // Warm only a single unambiguous choice from the directory. The profile
  // response still decides what can be displayed and which calendar to fetch.
  useEffect(() => {
    if (!key || !profile.isLoading) return;
    const people = client.getQueryData<PublicEmployeeItem[]>(therapistKeys.lists());
    const person = people?.find(item => item.id === key || item.slug === key);
    const catalog = client.getQueryData<PublicCatalogRaw>(catalogKeys.all);
    if (!person?.isBookable || !catalog) return;
    const services = getProfileBookingServices(catalog, person.serviceIds, clinicId, serviceId);
    if (services.length !== 1) return;
    void client.prefetchQuery(bookingOptionsQuery(services[0].id, person.id));
    if (!branchId) void client.prefetchQuery(publicBranchesQuery());
  }, [client, key, profile.isLoading, clinicId, serviceId, branchId]);

  return profile;
}
