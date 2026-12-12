import React, { useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View, type ListRenderItem } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AppButton } from '@/components/ui/AppButton';
import { Chip } from '@/components/ui/Chip';
import { LocalizedHorizontalScroll } from '@/components/ui/LocalizedHorizontalScroll';
import { PackageCard } from '@/components/features/packages/PackageCard';
import { applyTherapistFilters, therapistFilters, type TherapistChip } from '@/features/therapists/therapistsFilter';
import { useClinics, usePackageFamilies, useTherapists } from '@/hooks/queries';
import { useDir } from '@/hooks/useDir';
import { useTabScrollRef } from '@/hooks/useTabScrollRef';
import { AquaBackground } from '@/theme/sawaa';
import { getFontName } from '@/theme/fonts';
import { sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';
import { useTabBarInset } from '@/theme/sawaa/useTabBarInset';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ClinicCard, filterClinics } from './ClinicCard';
import { DirectorySearch } from './DirectorySearch';
import { TherapistCard } from './TherapistCard';

type Audience = { signedIn: boolean };
interface DirectoryProps<T> {
  title: string;
  controls: React.ReactNode;
  items: T[];
  renderItem: ListRenderItem<T>;
  empty: string;
  query: { isError: boolean; isLoading: boolean; isRefetching: boolean; refetch: () => Promise<unknown> };
}

/** Each tab owns its list, scroll position, filters and retry. Booking params belong to the pushed screens. */
function DirectoryList<T extends { id: string }>({ title, controls, items, renderItem, empty, query }: DirectoryProps<T>) {
  const { t } = useTranslation();
  const dir = useDir();
  const colors = useSawaaColors();
  const insets = useSafeAreaInsets();
  const bottom = useTabBarInset();
  const ref = useTabScrollRef();
  const message = [styles.message, { color: colors.ink[700], fontFamily: getFontName(dir.locale, '400') }];
  return (
    <AquaBackground>
      <FlatList ref={ref} data={items} renderItem={renderItem} keyExtractor={item => item.id}
        contentContainerStyle={[styles.list, { paddingTop: insets.top + sawaaSpacing.sm, paddingBottom: bottom }]}
        keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
        refreshing={Boolean(query.isRefetching)} onRefresh={() => { void query.refetch(); }}
        ListHeaderComponent={(
          <View style={styles.header}>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.ink[900],
              fontFamily: getFontName(dir.locale, '700'), textAlign: dir.textAlign, writingDirection: dir.writingDirection }]}>
              {title}
            </Text>
            {controls}
            {query.isError ? <>
              <Text style={message}>{t('guest.loadError')}</Text>
              <AppButton variant="soft" label={t('common.retry')} onPress={() => { void query.refetch(); }} />
            </> : null}
          </View>
        )}
        ListEmptyComponent={query.isLoading ? <ActivityIndicator color={colors.teal[700]} />
          : query.isError ? null : <Text style={message}>{empty}</Text>}
      />
    </AquaBackground>
  );
}

export function ClinicsTab({ signedIn }: Audience) {
  const { t } = useTranslation();
  const router = useRouter();
  const query = useClinics();
  const [term, setTerm] = useState('');
  return (
    <DirectoryList title={t('clinics.title')} query={query} items={filterClinics(query.data ?? [], term)}
      empty={t(term.trim() ? 'common.noResults' : 'clinics.empty')}
      controls={<DirectorySearch value={term} onChangeText={setTerm} placeholder={t('clinics.searchPlaceholder')}
        accessibilityLabel={t('clinics.searchPlaceholder')} testID="clinic-search" />}
      renderItem={({ item }) => <ClinicCard clinic={item} onPress={() => router.push({
        pathname: signedIn ? '/(client)/clinic/[id]' : '/public-clinic/[id]', params: { id: item.id },
      })} />} />
  );
}

export function SpecialistsTab({ signedIn }: Audience) {
  const { t } = useTranslation();
  const dir = useDir();
  const router = useRouter();
  const query = useTherapists();
  const [term, setTerm] = useState('');
  const [filter, setFilter] = useState<TherapistChip>(null);
  return (
    <DirectoryList title={t('guest.therapists')} query={query}
      items={applyTherapistFilters(query.data ?? [], term, filter)}
      empty={t(term.trim() || filter ? 'common.noResults' : 'therapists.empty')}
      controls={<>
        <DirectorySearch value={term} onChangeText={setTerm} placeholder={t('therapists.searchPlaceholder')}
          accessibilityLabel={t('a11y.searchTherapists')} testID="therapist-search" />
        <LocalizedHorizontalScroll dir={dir} showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ flexDirection: dir.row, gap: sawaaSpacing.sm }}>
          <Chip label={t('therapists.filters.all')} selected={!filter} onPress={() => setFilter(null)} />
          {therapistFilters.map(key => <Chip key={key} label={t('therapists.filters.' + key)} selected={filter === key}
            onPress={() => setFilter(current => current === key ? null : key)} />)}
        </LocalizedHorizontalScroll>
      </>}
      renderItem={({ item }) => <TherapistCard item={item} onPress={() => {
        const id = item.slug || item.id;
        router.push(signedIn ? { pathname: '/(client)/employee/[id]', params: { id, steps: '3' } }
          : { pathname: '/public-detail/[kind]/[id]', params: { kind: 'therapist', id } });
      }} />} />
  );
}

export function PackagesTab({ signedIn }: Audience) {
  const { t } = useTranslation();
  const router = useRouter();
  const query = usePackageFamilies();
  const items = (query.data ?? []).filter(family =>
    family.isPublic !== false && family.isActive !== false && !family.archivedAt);
  return (
    <DirectoryList title={t('guest.packages')} query={query} items={items} empty={t('packages.empty')}
      controls={signedIn ? <AppButton variant="soft" label={t('packages.balance')}
        onPress={() => router.push('/(client)/packages/purchases')} /> : null}
      renderItem={({ item }) => <PackageCard family={item} onPress={() => router.push(signedIn
        ? { pathname: '/(client)/packages/[id]', params: { id: item.id } }
        : { pathname: '/public-detail/[kind]/[id]', params: { kind: 'package', id: item.id } })} />} />
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: sawaaSpacing.lg, gap: sawaaSpacing.md, flexGrow: 1 },
  header: { gap: sawaaSpacing.md },
  title: { fontSize: sawaaType.screenTitle.fontSize, lineHeight: sawaaType.screenTitle.lineHeight },
  message: { fontSize: sawaaType.body.fontSize, lineHeight: sawaaType.body.lineHeight, textAlign: 'center', paddingVertical: sawaaSpacing.lg },
});
