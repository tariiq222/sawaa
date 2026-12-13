import { useCallback, useMemo } from 'react';

import { deriveClinics } from '@/lib/clinics';
import { usePublicCatalog } from './useCatalogDepartments';
import { useTherapists } from './useTherapists';

/** Kept for import compatibility. Clinics are a projection of the two public resources. */
export const clinicKeys = { list: ['clinics', 'list'] as const };

export function useClinics(enabled = true) {
  const catalog = usePublicCatalog(enabled);
  const people = useTherapists(enabled);
  // Never turn a missing dependency into a successful empty bookable directory.
  const data = useMemo(() => catalog.data && people.data
    ? deriveClinics(catalog.data, people.data) : undefined, [catalog.data, people.data]);
  const isError = catalog.isError || people.isError;
  const { refetch: refetchCatalog, isError: catalogFailed } = catalog;
  const { refetch: refetchPeople, isError: peopleFailed } = people;
  const refetch = useCallback(() => {
    const failed = catalogFailed || peopleFailed;
    return Promise.all([
      ...(!failed || catalogFailed ? [refetchCatalog({ cancelRefetch: false })] : []),
      ...(!failed || peopleFailed ? [refetchPeople({ cancelRefetch: false })] : []),
    ]);
  }, [catalogFailed, peopleFailed, refetchCatalog, refetchPeople]);
  const isFetching = catalog.isFetching || people.isFetching;
  return {
    data, refetch, isError,
    error: catalog.error ?? people.error,
    isLoading: !isError && (catalog.isLoading || people.isLoading),
    isPending: !isError && (catalog.isPending || people.isPending),
    isSuccess: catalog.isSuccess && people.isSuccess,
    isFetching,
    isRefetching: data !== undefined && isFetching,
    isStale: catalog.isStale || people.isStale,
  };
}
