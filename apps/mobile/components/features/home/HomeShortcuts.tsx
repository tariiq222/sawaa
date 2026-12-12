import React from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { ClipboardList, Search, UsersRound } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { GlassSurface } from '@/theme/sawaa/GlassSurface';
import { sawaaRadius, sawaaSpacing } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';

export function HomeSearch({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const dir = useDir();
  const colors = useSawaaColors();
  return (
    <GlassSurface recipe="frost" radius={sawaaRadius.xl} onPress={onPress}
      accessibilityLabel={t('home.searchDirectory')} testID="home-search"
      style={[styles.search, { flexDirection: dir.row }]}>
      <Search size={21} color={colors.teal[700]} strokeWidth={1.75} />
      <Text style={[styles.label, { color: colors.ink[700], fontFamily: getFontName(dir.locale, '400'),
        textAlign: dir.textAlign, writingDirection: dir.writingDirection }]}>{t('home.searchDirectory')}</Text>
    </GlassSurface>
  );
}

export function HomeShortcuts({ onPrograms, onAssessments }: {
  onPrograms?: () => void;
  onAssessments?: () => void;
}) {
  const { t } = useTranslation();
  const dir = useDir();
  const colors = useSawaaColors();
  const { width, fontScale } = useWindowDimensions();
  if (!onPrograms && !onAssessments) return null;
  const items = [
    { id: 'program', label: t('home.groupsShortcut'), icon: UsersRound, action: onPrograms },
    { id: 'assessment', label: t('home.assessmentsShortcut'), icon: ClipboardList, action: onAssessments },
  ];
  return (
    <View style={{ flexDirection: width / fontScale < 340 ? 'column' : dir.row, gap: sawaaSpacing.bento }}>
      {items.map(({ id, label, icon: Icon, action }) => action ? (
        <GlassSurface key={id} recipe="frost" radius={sawaaRadius.xl} onPress={action}
          testID={'home-shortcut-' + id} accessibilityLabel={label}
          style={[styles.shortcut, { flexDirection: dir.row }]}>
          <Icon size={22} color={colors.teal[700]} strokeWidth={1.75} />
          <Text style={[styles.label, { color: colors.ink[900], fontFamily: getFontName(dir.locale, '600'),
            textAlign: dir.textAlign, writingDirection: dir.writingDirection }]}>{label}</Text>
        </GlassSurface>
      ) : null)}
    </View>
  );
}

const styles = StyleSheet.create({
  search: { minHeight: 52, paddingHorizontal: sawaaSpacing.lg, paddingVertical: sawaaSpacing.sm, alignItems: 'center', gap: sawaaSpacing.md },
  shortcut: { flexGrow: 1, flexBasis: 0, minHeight: 64, padding: sawaaSpacing.md, alignItems: 'center', gap: sawaaSpacing.sm },
  label: { flex: 1, fontSize: 15, lineHeight: 22 },
});
