import React from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import { getProfileBookingGroups, getProfileBookingServices } from '@/lib/clinic-profile';
import type { PublicCatalogRaw } from '@/services/client/catalog';
import type { PublicEmployeeItem } from '@/services/client/employees';
import { sawaaRadius } from '@/theme/sawaa/tokens';

import { AppointmentDirectory, DirectoryFrame, DirectoryNote } from './AppointmentDirectory';
import { BookingProfile } from './BookingProfile';

interface TherapistProfileViewProps {
  employee: PublicEmployeeItem | undefined;
  loading: boolean;
  employeeError?: boolean;
  onRetryEmployee?: () => void;
  catalogError?: boolean;
  onRetryCatalog?: () => void;
  catalog: PublicCatalogRaw | undefined;
  catalogLoading: boolean;
  clinicId?: string;
  serviceId?: string;
  steps?: string;
  branchId?: string;
  signedIn: boolean;
  onBack: () => void;
}

export function TherapistProfileView({
  employee, loading, catalog, catalogLoading, employeeError, catalogError, onRetryEmployee, onRetryCatalog,
  clinicId, serviceId, steps, branchId, onBack, signedIn,
}: TherapistProfileViewProps) {
  const { t } = useTranslation();
  function content() {
    if (employeeError) return <ErrorState onRetry={onRetryEmployee} />;
    if (loading) return <Skeleton height={120} radius={sawaaRadius.tile} />;
    if (!employee) return <DirectoryNote>{t('guest.empty')}</DirectoryNote>;
    if (catalogError || catalogLoading || !catalog) {
      return (
        <>
          <BookingProfile person={employee} />
          {catalogError ? <ErrorState onRetry={onRetryCatalog} />
            : catalogLoading ? <Skeleton height={94} radius={sawaaRadius.tile} />
              : <DirectoryNote>{t('employeeProfile.noServices')}</DirectoryNote>}
        </>
      );
    }
    const scoped = getProfileBookingServices(catalog, employee.serviceIds, clinicId, serviceId);
    const { clinics, serviceGroups } = getProfileBookingGroups(catalog, scoped);
    return (
      <AppointmentDirectory key={JSON.stringify([employee.id, clinicId, serviceId])}
        fixedPractitioner={employee} practitioners={[employee]} groups={[...clinics, ...serviceGroups]}
        steps={steps} signedIn={signedIn} branchId={branchId} />
    );
  }
  return <DirectoryFrame onBack={onBack}>{content()}</DirectoryFrame>;
}
