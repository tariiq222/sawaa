import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { clinicPhoto } from '@/assets/photos/clinicPhoto';
import { AppointmentTimes } from '@/components/features/booking/AppointmentTimes';
import { BookingScreenFrame } from '@/components/features/booking/BookingScreenFrame';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { PhotoTile } from '@/components/ui/PhotoTile';
import { Tile } from '@/components/ui/Tile';
import { useDir } from '@/hooks/useDir';
import type { PublicCatalogCategory, PublicService } from '@/services/client/catalog';
import type { PublicEmployeeItem } from '@/services/client/employees';
import { getFontName } from '@/theme/fonts';
import { sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';
import { BookingProfile, ChangeSelectionButton, InlineAction } from './BookingProfile';
import { ServiceRow } from './ServiceRow';
import { TherapistCard } from './TherapistCard';

export interface ServiceGroup {
  category?: PublicCatalogCategory;
  services: PublicService[];
}

interface Props {
  groups: ServiceGroup[];
  practitioners: PublicEmployeeItem[];
  signedIn: boolean;
  steps?: string;
  branchId?: string;
  /** Clinic entry supplies its own photo. A profile started elsewhere derives it from the selection. */
  clinicHeader?: React.ReactNode;
  fixedPractitioner?: PublicEmployeeItem;
}

export function DirectoryFrame({ onBack, children }: React.PropsWithChildren<{ onBack: () => void }>) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <BookingScreenFrame>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.stack, {
        paddingHorizontal: sawaaSpacing.lg, paddingTop: insets.top + sawaaSpacing.md,
        paddingBottom: insets.bottom + sawaaSpacing['2xl'],
      }]}>
        <ScreenHeader title={t('booking.chooseAppointment')} onBack={onBack} />
        {children}
      </ScrollView>
    </BookingScreenFrame>
  );
}

export function DirectoryNote({ children }: React.PropsWithChildren) {
  const dir = useDir();
  const colors = useSawaaColors();
  return <Text style={[styles.body, { color: colors.ink[700], textAlign: dir.textAlign,
    writingDirection: dir.writingDirection, fontFamily: getFontName(dir.locale, '400') }]}>{children}</Text>;
}

function serviceDescription(service: PublicService, isRTL: boolean) {
  const title = isRTL ? service.nameAr : service.nameEn || service.nameAr;
  const description = (isRTL ? service.descriptionAr : service.descriptionEn?.trim() || service.descriptionAr)?.trim();
  return description && description !== title.trim() ? description : null;
}

function ServiceSummary({ service, onChange }: { service: PublicService; onChange?: () => void }) {
  const { t } = useTranslation();
  const dir = useDir();
  const colors = useSawaaColors();
  const name = dir.isRTL ? service.nameAr : service.nameEn || service.nameAr;
  const description = serviceDescription(service, dir.isRTL);
  return (
    <Tile padding={sawaaSpacing.md}>
      <View style={[styles.line, { flexDirection: dir.row }]}>
        <View style={styles.serviceCopy}>
          <Text style={[styles.service, {
            color: colors.ink[900], fontFamily: getFontName(dir.locale, '700'),
            textAlign: dir.textAlign, writingDirection: dir.writingDirection,
          }]}>{name}</Text>
          {description ? <DirectoryNote>{description}</DirectoryNote> : null}
        </View>
        {onChange ? <ChangeSelectionButton label={t('booking.changeService')} onPress={onChange} /> : null}
      </View>
    </Tile>
  );
}

/** One progressive page for both entry points. Choices are IDs, never stale copies of server rows. */
export function AppointmentDirectory({ groups, practitioners, fixedPractitioner, signedIn, steps, branchId, clinicHeader }: Props) {
  const { t } = useTranslation();
  const dir = useDir();
  const [chosenService, setService] = useState<string>();
  const [chosenPerson, setPerson] = useState<string>();
  const name = (item: PublicService | PublicCatalogCategory) => dir.isRTL ? item.nameAr : item.nameEn || item.nameAr;
  const choices = groups.flatMap(({ category, services }) => services.map(service => ({ category, service })));
  const choice = chosenService ? choices.find(c => c.service.id === chosenService) : choices.length === 1 ? choices[0] : undefined;
  const service = choice?.service;
  const category = choice?.category;
  const clinic = category && (category.kind ?? 'CLINIC') === 'CLINIC' ? category : undefined;
  const people = service ? practitioners.filter(p => p.isBookable && p.serviceIds.includes(service.id)) : [];
  const person = chosenPerson ? people.find(p => p.id === chosenPerson) : people.length === 1 ? people[0] : undefined;
  const profile = fixedPractitioner ?? person;
  const changeService = () => { setService(undefined); setPerson(undefined); };
  const changePerson = () => setPerson(undefined);
  const canChange = choices.length > 1;
  const isDirect = clinic?.bookingMode === 'DIRECT';
  const unavailable = fixedPractitioner && !fixedPractitioner.isBookable;
  return (
    <>
      {clinicHeader ?? (clinic ? (
        <PhotoTile source={clinicPhoto(clinic)} label={name(clinic)} height={116} accessibilityLabel={name(clinic)} />
      ) : null)}
      {profile ? (
        <BookingProfile key={profile.id} person={profile} onChange={!fixedPractitioner && people.length > 1 ? changePerson : undefined} />
      ) : null}
      {!choice && choices.length > 0 ? (
        <View style={styles.stack}>
          <SectionHeader title={t('booking.chooseService')} />
          {groups.map(group => {
            const direct = group.category?.bookingMode === 'DIRECT';
            return (
              <View style={styles.stack} key={group.category?.id ?? 'standalone'}>
                {!clinicHeader && group.category && !direct ? <DirectoryNote>{name(group.category)}</DirectoryNote> : null}
                {group.services.map(item => (
                  <ServiceRow key={item.id}
                    title={direct && group.category ? name(group.category) : name(item)}
                    subtitle={direct ? null : serviceDescription(item, dir.isRTL)}
                    testID={`employee-service-${item.id}`}
                    onPress={() => { setService(item.id); setPerson(undefined); }} />
                ))}
              </View>
            );
          })}
        </View>
      ) : null}
      {choice && !isDirect ? (
        <>
          {!clinic && category ? <DirectoryNote>{name(category)}</DirectoryNote> : null}
          <ServiceSummary key={choice.service.id} service={choice.service} onChange={canChange ? changeService : undefined} />
        </>
      ) : isDirect && canChange ? <InlineAction label={t('booking.changeClinic')} onPress={changeService} /> : null}
      {unavailable ? <DirectoryNote>{t('employeeProfile.unavailable')}</DirectoryNote>
        : !choices.length ? <DirectoryNote>{t('employeeProfile.noServices')}</DirectoryNote>
        : choice && !person ? (
          <View style={styles.stack}>
            {people.length ? <SectionHeader title={t('booking.chooseTherapist')} /> : <DirectoryNote>{t('therapists.empty')}</DirectoryNote>}
            {people.map(item => (
              <TherapistCard key={item.id} item={item} compact onPress={() => setPerson(item.id)} />
            ))}
          </View>
        ) : choice && person ? (
          <AppointmentTimes key={JSON.stringify([clinic?.id, choice.service.id, person.id, branchId])}
            clinicId={clinic?.id} serviceId={choice.service.id} employeeId={person.id}
            signedIn={signedIn} branchId={branchId} steps={steps} />
        ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  stack: { gap: sawaaSpacing.bento },
  line: { alignItems: 'center', gap: sawaaSpacing.md },
  serviceCopy: { flex: 1, minWidth: 0, gap: sawaaSpacing.xs },
  service: { fontSize: 16, lineHeight: sawaaType.subheading.lineHeight },
  body: { fontSize: sawaaType.body.fontSize, lineHeight: 22 },
});
