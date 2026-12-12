import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { DirectorySearch } from '@/components/features/directory/DirectorySearch';
import { AppButton } from '@/components/ui/AppButton';
import type { useDirectoryContent, SearchMode } from '@/hooks/queries/useDirectoryContent';
import { filterDirectoryResults } from '@/lib/home-directory';
import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { sawaaSpacing } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';
import { HomeServicesGrid } from './HomeServicesGrid';

export function HomeDirectory({ directory, signedIn, searchMode, closeSearch }: {
  directory: ReturnType<typeof useDirectoryContent>;
  signedIn: boolean;
  searchMode: SearchMode;
  closeSearch: () => void;
}) {
  const { t } = useTranslation();
  const colors = useSawaaColors();
  const dir = useDir();
  const [search, setSearch] = useState('');
  const { results, sources } = directory;
  const items = filterDirectoryResults(results, searchMode === 'all' ? 'all' : 'service', search);
  const failed = sources.filter(query => query.isError);
  const loading = sources.some(query => query.isLoading);
  const placeholder = searchMode === 'assessment' ? 'home.assessmentsShortcut'
    : searchMode === 'all' ? 'home.searchDirectory' : 'home.serviceSearch';
  const text = { fontFamily: getFontName(dir.locale, '400'), color: colors.ink[700], textAlign: dir.textAlign } as const;

  return (
    <View style={styles.stack}>
      <View style={[styles.search, { flexDirection: dir.row }]}>
        <View style={styles.field}>
          <DirectorySearch autoFocus={searchMode === 'all'} value={search} onChangeText={setSearch}
            testID="home-search-input" accessibilityLabel={t('common.search')}
            placeholder={t(placeholder)} />
        </View>
        <AppButton variant="ghost" size="sm" label={t('common.cancel')} onPress={closeSearch} />
      </View>
      {loading && !items.length ? <ActivityIndicator color={colors.teal[700]} /> : null}
      {failed.length > 0 ? (
        <View style={[styles.search, { flexDirection: dir.row }]}>
          <Text style={[styles.field, text]}>{t('home.sectionLoadError')}</Text>
          <AppButton variant="soft" size="sm" label={t('common.retry')}
            onPress={() => { failed.forEach(query => { void query.refetch(); }); }} />
        </View>
      ) : null}
      {!loading && !failed.length && !items.length ? <Text style={text}>{t('common.noResults')}</Text> : null}
      {items.length > 0 ? <HomeServicesGrid items={items} signedIn={signedIn} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: sawaaSpacing.md },
  search: { alignItems: 'center', gap: sawaaSpacing.xs },
  field: { flex: 1, minWidth: 0 },
});
