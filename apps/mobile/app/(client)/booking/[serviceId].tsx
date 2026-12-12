import React from 'react';
import { ScrollView } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppointmentTimes } from '@/components/features/booking/AppointmentTimes';
import { BookingPractitionerTile } from '@/components/features/booking/BookingPractitionerTile';
import { BookingScreenFrame } from '@/components/features/booking/BookingScreenFrame';
import { BookingStepHeader } from '@/components/features/booking/BookingStepHeader';
import { bookingStep } from '@/features/booking/booking-entry';
import { useAppSelector } from '@/hooks/use-redux';
import { goBackOrHome } from '@/lib/navigation';
import { sawaaSpacing } from '@/theme/sawaa/tokens';

/** Compatibility entry for service lists and existing deep links. */
export default function BookingTypeScreen() {
  const { clinicId, serviceId, employeeId, branchId, steps } = useLocalSearchParams<{
    clinicId?: string; serviceId: string; employeeId?: string; branchId?: string; steps?: string;
  }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const signedIn = useAppSelector(state => Boolean(state.auth.token));
  return (
    <BookingScreenFrame>
      <ScrollView contentContainerStyle={{
        paddingHorizontal: sawaaSpacing.lg, gap: sawaaSpacing.bento,
        paddingTop: insets.top + sawaaSpacing.md, paddingBottom: insets.bottom + sawaaSpacing.xl,
      }}>
        <BookingStepHeader {...bookingStep('time', steps)} phase="time" title={t('booking.chooseAppointment')}
          onBack={() => goBackOrHome(router, signedIn ? '/(client)/(tabs)/home' : '/(guest)/home')} />
        <BookingPractitionerTile clinicId={clinicId} serviceId={serviceId} employeeId={employeeId} />
        <AppointmentTimes clinicId={clinicId} serviceId={serviceId} employeeId={employeeId ?? ''}
          branchId={branchId} signedIn={signedIn} steps={steps} />
      </ScrollView>
    </BookingScreenFrame>
  );
}
