import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { ExploreDirectory } from '@/components/features/explore/ExploreDirectory';
import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { AquaBackground } from '@/theme/sawaa';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';
import { sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useTabBarInset } from '@/theme/sawaa/useTabBarInset';

export default function PublicExploreScreen() {
  const insets = useSafeAreaInsets();
  const tabBarInset = useTabBarInset();
  const { t } = useTranslation();
  const dir = useDir();
  const colors = useSawaaColors();

  return (
    <AquaBackground>
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingTop: insets.top + sawaaSpacing.sm, paddingBottom: tabBarInset }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.ink[900], fontFamily: getFontName(dir.locale, '700'), textAlign: dir.textAlign }]}>
          {t('tabs.explore')}
        </Text>
        <ExploreDirectory />
      </ScrollView>
    </AquaBackground>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: sawaaSpacing.lg, gap: sawaaSpacing.bento },
  title: { fontSize: sawaaType.screenTitle.fontSize, lineHeight: sawaaType.screenTitle.lineHeight, marginBottom: sawaaSpacing.xs },
});
