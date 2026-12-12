import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { getCategoryBookingServices } from '@sawaa/shared/catalog';

import { AppointmentDirectory, DirectoryFrame, DirectoryNote } from '@/components/features/directory/AppointmentDirectory';
import { ClinicProfileHeader } from '@/components/features/directory/ClinicProfileHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAppSelector } from '@/hooks/use-redux';
import { useClinics, usePublicCatalog, useTherapists } from '@/hooks/queries';
import { goBackOrHome } from '@/lib/navigation';
import { sawaaRadius } from '@/theme/sawaa/tokens';

export default function ClinicDetailScreen() {
  const { id, branchId } = useLocalSearchParams<{ id: string; branchId?: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const signedIn = useAppSelector(state => Boolean(state.auth.token));
  const directory = useClinics();
  const catalog = usePublicCatalog();
  const practitioners = useTherapists();
  const clinic = directory.data?.find(item => item.id === id);
  const list = signedIn ? '/(client)/clinics' : '/public-list/clinics';

  function content() {
    if (directory.isLoading) return <Skeleton height={160} radius={sawaaRadius.tile} />;
    if (directory.isError) {
      return <EmptyState icon="alert-circle-outline" title={t('common.error')} actionLabel={t('common.retry')}
        onAction={() => { void directory.refetch(); }} tone="danger" />;
    }
    if (!clinic) {
      return <EmptyState icon="information-circle-outline" title={t('clinics.notFound')}
        actionLabel={t('clinics.title')} onAction={() => router.replace(list)} />;
    }

    const header = <ClinicProfileHeader clinic={clinic} />;
    if (catalog.isError || practitioners.isError) {
      return <>{header}<EmptyState icon="cloud-offline-outline" title={t('guest.loadError')} tone="danger"
        actionLabel={t('common.retry')} onAction={() => {
          if (catalog.isError) void catalog.refetch();
          if (practitioners.isError) void practitioners.refetch();
        }} /></>;
    }
    if (catalog.isLoading || practitioners.isLoading) return <>{header}<Skeleton height={94} radius={sawaaRadius.tile} /></>;

    const category = catalog.data?.categories.find(item => item.id === clinic.id && (item.kind ?? 'CLINIC') === 'CLINIC');
    const services = category && (category.bookingMode ?? 'SERVICES') === clinic.bookingMode
      ? getCategoryBookingServices(category, catalog.data?.services ?? []).filter(service =>
        clinic.serviceIds.includes(service.id) && (clinic.bookingMode !== 'DIRECT' || clinic.directServiceId === service.id))
      : [];
    if (!category || !services.length) {
      return <>{header}<DirectoryNote>{t(clinic.bookingMode === 'DIRECT' ? 'clinics.bookingSetupMissing' : 'booking.serviceUnavailable')}</DirectoryNote></>;
    }
    return <AppointmentDirectory key={id} clinicHeader={header} groups={[{ category, services }]}
      practitioners={practitioners.data ?? []} signedIn={signedIn} branchId={branchId} />;
  }
  return (
    <DirectoryFrame onBack={() => goBackOrHome(router, signedIn ? '/(client)/clinics' : '/(guest)/home')}>
      {content()}
    </DirectoryFrame>
  );
}
