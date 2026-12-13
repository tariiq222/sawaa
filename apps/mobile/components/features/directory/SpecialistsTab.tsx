import React, { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Keyboard, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SlidersHorizontal } from 'lucide-react-native';
import { AppButton } from '@/components/ui/AppButton';
import { Chip } from '@/components/ui/Chip';
import { LocalizedHorizontalScroll } from '@/components/ui/LocalizedHorizontalScroll';
import { matchingSpecialists, specialtyChoices, type SpecialistFilters } from '@/features/therapists/specialist-directory';
import { useDir } from '@/hooks/useDir';
import { useTabScrollRef } from '@/hooks/useTabScrollRef';
import { usePublicCatalog, useTherapists } from '@/hooks/queries';
import { deriveClinics } from '@/lib/clinics';
import { getFontName } from '@/theme/fonts';
import { AquaBackground } from '@/theme/sawaa';
import { sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';
import { useTabBarInset } from '@/theme/sawaa/useTabBarInset';
import { DirectorySearch } from './DirectorySearch';
import { SpecialistFilterSheet } from './SpecialistFilterSheet';
import { SpecialistTile } from './SpecialistTile';

export function SpecialistsTab({ signedIn }: { signedIn: boolean }) {
  const { t } = useTranslation();
  const dir = useDir();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useSawaaColors();
  const bottom = useTabBarInset();
  const ref = useTabScrollRef();
  const { width, fontScale } = useWindowDimensions();
  const columns = width / Math.max(1, fontScale) < 275 ? 1 : 2;
  const query = useTherapists();
  const catalog = usePublicCatalog();
  const [term, setTerm] = useState('');
  const [filters, setFilters] = useState<SpecialistFilters>({});
  const [sheetOpen, setSheetOpen] = useState(false);
  const people = useMemo(() => query.data ?? [], [query.data]);
  const clinics = useMemo(() => catalog.data ? deriveClinics(catalog.data, people) : [], [catalog.data, people]);
  const specialties = useMemo(() => specialtyChoices(people, dir.isRTL), [people, dir.isRTL]);
  const results = useMemo(() => matchingSpecialists(people, clinics, term, filters), [people, clinics, term, filters]);
  const selectedCount = Object.values(filters).filter(Boolean).length;
  const filtering = selectedCount > 0 || Boolean(term.trim());
  const row = { flexDirection: dir.row };
  const locale = dir.isRTL ? 'ar-SA' : 'en-US';
  const message = { textAlign: dir.textAlign, fontFamily: getFontName(dir.locale, '400'), color: colors.ink[700] };
  const refresh = () => { void query.refetch(); void catalog.refetch(); };
  const reset = () => { setFilters({}); setTerm(''); };
  const failed = query.isError || catalog.isError;
  const loading = query.isLoading || (Boolean(filters.clinicId) && catalog.isLoading);
  const filterLabel = t('therapists.filters.open') + (selectedCount ? ' · ' + selectedCount.toLocaleString(locale) : '');
  return (
    <AquaBackground>
      <FlatList key={columns} ref={ref} testID="specialist-grid" numColumns={columns}
        data={results} keyExtractor={person => person.id}
        columnWrapperStyle={columns === 2 ? [styles.columns, row] : undefined}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}
        refreshing={Boolean(query.isRefetching || catalog.isRefetching)} onRefresh={refresh}
        contentContainerStyle={[styles.list, { paddingTop: insets.top + sawaaSpacing.sm, paddingBottom: bottom }]}
        ListHeaderComponent={(
          <View style={styles.header}>
            <View style={[styles.line, row]}>
              <Text accessibilityRole="header" style={[styles.title, message,
                { fontFamily: getFontName(dir.locale, '700'), color: colors.ink[900] }]}>{t('guest.therapists')}</Text>
              <AppButton size="sm" variant="soft" testID="specialist-filters" label={filterLabel}
                labelStyle={styles.filterLabel} icon={<SlidersHorizontal size={18} color={colors.teal[700]} />}
                onPress={() => { Keyboard.dismiss(); setSheetOpen(true); }} />
            </View>
            <DirectorySearch value={term} onChangeText={setTerm} placeholder={t('therapists.searchPlaceholder')}
              accessibilityLabel={t('a11y.searchTherapists')} testID="therapist-search" />
            {specialties.length ? (
              <LocalizedHorizontalScroll dir={dir} keyboardShouldPersistTaps="handled"
                showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                <Chip label={t('therapists.filters.all')} selected={!filters.specialty}
                  onPress={() => setFilters(old => ({ ...old, specialty: undefined }))} />
                {specialties.map(({ value, label }) => <Chip key={value} label={label} selected={filters.specialty === value}
                  onPress={() => setFilters(old => ({ ...old, specialty: old.specialty === value ? undefined : value }))} />)}
              </LocalizedHorizontalScroll>
            ) : null}
            {filtering ? (
              <View style={[styles.line, row]}>
                <Text accessibilityLiveRegion="polite" style={message}>
                  {t('therapists.filters.results', { number: results.length.toLocaleString(locale) })}
                </Text>
                <AppButton variant="ghost" size="sm" labelStyle={styles.filterLabel} testID="clear-specialist-filters"
                  label={t('therapists.filters.clear')} onPress={reset} />
              </View>
            ) : null}
            {failed ? (
              <View style={[styles.line, row]}>
                <Text style={[styles.flex, message]}>{t(query.isError ? 'guest.loadError' : 'clinics.loadError')}</Text>
                <AppButton size="sm" variant="soft" label={t('common.retry')} onPress={refresh} />
              </View>
            ) : null}
          </View>
        )}
        ListEmptyComponent={loading ? <ActivityIndicator color={colors.teal[700]} /> : failed ? null
          : <Text style={[message, styles.empty]}>{t(filtering ? 'common.noResults' : 'therapists.empty')}</Text>}
        renderItem={({ item }) => (
          <View style={columns === 2 ? styles.half : styles.full}>
            <SpecialistTile person={item} onPress={() => {
              const params = { id: item.slug || item.id, ...(filters.clinicId ? { clinicId: filters.clinicId } : {}) };
              router.push(signedIn ? { pathname: '/(client)/employee/[id]', params: { ...params, steps: '3' } }
                : { pathname: '/public-detail/[kind]/[id]', params: { ...params, kind: 'therapist' } });
            }} />
          </View>
        )}
      />
      {sheetOpen ? <SpecialistFilterSheet initial={filters} people={people} clinics={clinics}
        specialties={specialties} term={term} onClose={() => setSheetOpen(false)}
        onApply={next => { setFilters(next); setSheetOpen(false); }} /> : null}
    </AquaBackground>
  );
}

const styles = StyleSheet.create({
  list: { flexGrow: 1, paddingHorizontal: sawaaSpacing.lg, gap: sawaaSpacing.md },
  header: { gap: sawaaSpacing.md },
  line: { justifyContent: 'space-between', alignItems: 'center', gap: sawaaSpacing.sm },
  title: { flexShrink: 1, fontSize: sawaaType.screenTitle.fontSize, lineHeight: sawaaType.screenTitle.lineHeight },
  filterLabel: { fontSize: 14, lineHeight: 21 },
  chips: { gap: sawaaSpacing.sm },
  columns: { justifyContent: 'space-between', alignItems: 'stretch' },
  half: { width: '48.5%' },
  full: { width: '100%' },
  flex: { flex: 1 },
  empty: { textAlign: 'center', paddingVertical: sawaaSpacing.xl },
});
