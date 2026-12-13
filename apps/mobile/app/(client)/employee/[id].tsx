import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { TherapistProfileView } from '@/components/features/directory/TherapistProfileView';
import { usePublicCatalog, useTherapist } from '@/hooks/queries';
import { goBackOrHome } from '@/lib/navigation';

export default function EmployeeProfileScreen() {
  const { id, clinicId, serviceId, steps, branchId } = useLocalSearchParams<{ id: string; clinicId?: string; serviceId?: string; steps?: string; branchId?: string }>();
  const router = useRouter();
  const { data: employee, isLoading: employeeLoading, isError: employeeError, refetch: refetchEmployee } = useTherapist(id, { clinicId, serviceId, branchId });
  const { data: catalog, isLoading: catalogLoading, isError: catalogError, refetch: refetchCatalog } = usePublicCatalog();

  return (
    <TherapistProfileView
      employee={employee}
      loading={employeeLoading}
      catalog={catalog}
      catalogLoading={catalogLoading}
      employeeError={employeeError}
      catalogError={catalogError}
      onRetryEmployee={() => void refetchEmployee()}
      onRetryCatalog={() => void refetchCatalog()}
      clinicId={clinicId}
      serviceId={serviceId}
      onBack={() => goBackOrHome(router, '/(client)/(tabs)/home')}
      signedIn
      steps={steps}
      branchId={branchId}
    />
  );
}
