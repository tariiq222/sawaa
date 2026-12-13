import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  programsService,
  type EnrollInProgramResponse,
  type Program,
} from '@/services/client/group-sessions';
import { invalidateClientBookingResources } from './invalidateClientBookingResources';

export const programKeys = {
  all: ['programs'] as const,
  lists: () => [...programKeys.all, 'list'] as const,
  detail: (id: string) => [...programKeys.all, 'detail', id] as const,
};

/** @deprecated use programKeys */
export const groupSessionKeys = programKeys;

export function useGroupSessions(enabled = true) {
  return useQuery<Program[]>({
    queryKey: programKeys.lists(),
    enabled,
    queryFn: () => programsService.list(),
  });
}

export function useGroupSession(id: string | undefined) {
  return useQuery<Program>({
    queryKey: programKeys.detail(id ?? ''),
    queryFn: () => programsService.get(id as string),
    enabled: Boolean(id),
  });
}

export function useBookGroupSession() {
  const queryClient = useQueryClient();
  return useMutation<EnrollInProgramResponse, Error, string>({
    mutationFn: (id) => programsService.enroll(id),
    onSuccess: async (_data, id) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: programKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: programKeys.detail(id) }),
        invalidateClientBookingResources(queryClient),
      ]);
    },
  });
}

/** @deprecated use useBookGroupSession (still references programsService.enroll). */
export const useEnrollInProgram = useBookGroupSession;
