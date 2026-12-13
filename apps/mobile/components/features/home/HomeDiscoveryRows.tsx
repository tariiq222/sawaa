import React from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { SpecialistTile } from '@/components/features/directory/SpecialistTile';
import { LocalizedHorizontalScroll } from '@/components/ui/LocalizedHorizontalScroll';
import { useDir } from '@/hooks/useDir';
import type { ClinicEntry } from '@/lib/clinics';
import { directoryHref } from '@/lib/visitor-navigation';
import type { PublicEmployeeItem } from '@/services/client/employees';
import { sawaaSpacing } from '@/theme/sawaa/tokens';
import { FeaturedClinics } from './FeaturedClinics';
import { HomeBentoHeading } from './HomeBentoHeading';

interface HomeDiscoveryProps {
  clinics: ClinicEntry[];
  people: PublicEmployeeItem[];
  signedIn: boolean;
}

// Bound the number of portrait downloads on home. The directory owns the full list.
const PREVIEW_SIZE = 6;

function PreviewRow({ title, onSeeAll, children }: { title: string; onSeeAll: () => void; children: React.ReactNode }) {
  const dir = useDir();
  const { t } = useTranslation();
  return (
    <View style={styles.section}>
      <HomeBentoHeading title={title} actionLabel={t('home.seeAll')} onActionPress={onSeeAll} />
      <LocalizedHorizontalScroll dir={dir} showsHorizontalScrollIndicator={false}
        style={styles.scroll} contentContainerStyle={styles.list}>
        {children}
      </LocalizedHorizontalScroll>
    </View>
  );
}

export function HomeDiscoveryRows({ clinics, people, signedIn }: HomeDiscoveryProps) {
  const router = useRouter();
  const { t } = useTranslation();
  const { width, fontScale } = useWindowDimensions();
  const available = width - 2 * sawaaSpacing.lg;
  // Leave the next card visible as a cue to swipe. Widen cards at larger text sizes.
  const baseWidth = Math.max(158, Math.min(192, Math.floor(available * 0.42)));
  const cardWidth = Math.min(available, Math.round(baseWidth * Math.max(1, fontScale)));
  return (
    <>
      {clinics.length > 0 ? (
        <PreviewRow title={t('home.exploreClinics')} onSeeAll={() => router.navigate(directoryHref('CLINICS', signedIn))}>
          <FeaturedClinics clinics={clinics} signedIn={signedIn} width={cardWidth} />
        </PreviewRow>
      ) : null}
      {people.length > 0 ? (
        <PreviewRow title={t('home.meetSpecialists')} onSeeAll={() => router.navigate(directoryHref('SPECIALISTS', signedIn))}>
          {people.slice(0, PREVIEW_SIZE).map(person => (
            <View key={person.id} style={{ width: cardWidth }}>
              <SpecialistTile person={person} compact onPress={() => {
                const id = person.slug || person.id;
                router.push(signedIn ? { pathname: '/(client)/employee/[id]', params: { id, steps: '3' } }
                  : { pathname: '/public-detail/[kind]/[id]', params: { id, kind: 'therapist' } });
              }} />
            </View>
          ))}
        </PreviewRow>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  section: { gap: sawaaSpacing.bento, paddingTop: sawaaSpacing.sm },
  scroll: { marginHorizontal: -sawaaSpacing.lg },
  list: { paddingHorizontal: sawaaSpacing.lg, gap: sawaaSpacing.bento },
});
