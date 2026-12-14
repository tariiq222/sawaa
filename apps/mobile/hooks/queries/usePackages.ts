import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  BookMyPackageCreditInput,
  InitPackagePurchaseInput,
  NativePackagePurchaseInitResponse,
} from '@sawaa/shared/types';

import { useCallback } from 'react';
import { getSessionEpoch, isSessionCurrent } from '@/services/native-session-state';
import { useAppSelector } from '@/hooks/use-redux';
import { visibleFamilies } from '@/lib/public-packages';
import { PACKAGE_PAYMENT_POLL_INTERVAL_MS } from '@/lib/package-utils';
import { clientPackagesService } from '@/services/client';
import type { ClientPackageBookingResult, ClientPackageFamily, ClientPackagePurchaseRow } from '@/services/client/packages';

import { invalidateClientBookingResources } from './invalidateClientBookingResources';

export const packageKeys = {
  all: ['packages'] as const,
  families: () => [...packageKeys.all, 'families'] as const,
  family: (id: string) => [...packageKeys.families(), id] as const,
  purchases: () => [...packageKeys.all, 'purchases'] as const,
  purchase: (id: string) => [...packageKeys.purchases(), id] as const,
};

export function usePackageFamilies(enabled = true) {
  return useQuery<ClientPackageFamily[]>({
    queryKey: packageKeys.families(),
    enabled,
    queryFn: () => clientPackagesService.listFamilies(),
    select: visibleFamilies,
  });
}

export function usePackageFamily(id: string | undefined) {
  return useQuery<ClientPackageFamily>({
    queryKey: packageKeys.family(id ?? ''),
    queryFn: () => clientPackagesService.getFamily(id as string),
    enabled: Boolean(id),
  });
}

export function usePackagePurchases(enabled = true) {
  const clientId = useAppSelector((state) => state.auth.user?.id);
  return useQuery<ClientPackagePurchaseRow[]>({
    queryKey: [...packageKeys.purchases(), clientId],
    enabled: enabled && Boolean(clientId),
    queryFn: () => clientPackagesService.listPurchases(),
  });
}

/**
 * Reads one purchase. While `poll` is true and the purchase is PENDING it
 * refetches every few seconds; callers bound the polling by flipping `poll`
 * off (a declined or abandoned checkout stays PENDING on the server).
 */
export function usePackagePurchase(id: string | undefined, options: { poll?: boolean } = {}) {
  const poll = options.poll ?? true;
  const clientId = useAppSelector((state) => state.auth.user?.id);
  return useQuery<ClientPackagePurchaseRow>({
    queryKey: [...packageKeys.purchase(id ?? ''), clientId],
    queryFn: () => clientPackagesService.getPurchase(id as string),
    enabled: Boolean(id && clientId),
    refetchInterval: (query) => poll && query.state.data?.status === 'PENDING' ? PACKAGE_PAYMENT_POLL_INTERVAL_MS : false,
  });
}

export function useInitPackagePurchase() {
  const mutation = useMutation<NativePackagePurchaseInitResponse, Error, { input: InitPackagePurchaseInput; epoch: number }>({
    mutationFn: ({ input, epoch }) => {
      if (!isSessionCurrent(epoch)) throw new Error('Session changed during package checkout');
      return clientPackagesService.initPurchase(input);
    },
  });
  const { mutateAsync: runMutationAsync, mutate: runMutation } = mutation;
  const mutateAsync = useCallback((input: InitPackagePurchaseInput) =>
    runMutationAsync({ input, epoch: getSessionEpoch() }), [runMutationAsync]);
  const mutate = useCallback((input: InitPackagePurchaseInput) =>
    runMutation({ input, epoch: getSessionEpoch() }), [runMutation]);
  return { ...mutation, mutateAsync, mutate };
}

export function useBookPackageCredit(options?: { silentError?: boolean }) {
  const queryClient = useQueryClient();
  const epoch = getSessionEpoch();
  return useMutation<ClientPackageBookingResult, Error, BookMyPackageCreditInput>({
    retry: false,
    networkMode: 'always',
    meta: { silentError: options?.silentError === true },
    mutationFn: (input) => {
      if (!isSessionCurrent(epoch)) throw new Error('Session changed before booking');
      return clientPackagesService.bookCredit(input);
    },
    onSuccess: () => invalidateClientBookingResources(queryClient),
  });
}
