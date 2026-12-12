import React from 'react';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AppButton } from '@/components/ui/AppButton';
import { useClientBookings } from '@/hooks/queries';
import { useDir } from '@/hooks/useDir';
import type { PublicEmployeeItem } from '@/services/client/employees';

/** Mounted only for a client without an upcoming appointment. Never create a booking here. */
export function RepeatVisit({ people }: { people: PublicEmployeeItem[] }) {
  const { t } = useTranslation();
  const { isRTL } = useDir();
  const router = useRouter();
  const history = useClientBookings({ tab: 'past', status: 'completed', page: 1, limit: 1 });
  const last = history.data?.items[0];
  if (history.isError || last?.status !== 'completed') return null;
  const person = people.find(item => item.id === last.employeeId && item.isBookable);
  if (!person || !last.serviceId || !person.serviceIds.includes(last.serviceId)) return null;
  const name = (isRTL ? person.nameAr : person.nameEn) || person.nameAr || person.nameEn;
  if (!name) return null;
  const params = { id: person.slug || person.id, serviceId: last.serviceId };
  return (
    <AppButton testID="home-rebook" variant="soft" label={t('home.rebookWith', { name })}
      onPress={() => router.push({ pathname: '/(client)/employee/[id]', params })} />
  );
}
