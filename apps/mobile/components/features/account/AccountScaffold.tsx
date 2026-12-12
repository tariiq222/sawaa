import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { AquaBackground } from '@/theme/sawaa';
import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useTabScrollRef } from '@/hooks/useTabScrollRef';
import { useTabBarInset } from '@/theme/sawaa/useTabBarInset';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';

/** Tab-root chrome shared by the client and employee account tabs. */
export function AccountScaffold({ title, children, refreshing, onRefresh, onBack }: {
  title: string;
  onBack?: () => void;
  children: React.ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const tabBarInset = useTabBarInset();
  const scrollRef = useTabScrollRef();
  const dir = useDir();
  const colors = useSawaaColors();
  return (
    <AquaBackground>
      <ScrollView ref={scrollRef}
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + sawaaSpacing.sm, paddingBottom: onBack ? insets.bottom + sawaaSpacing.xl : tabBarInset }]}
        showsVerticalScrollIndicator={false}
        refreshControl={onRefresh ? <RefreshControl refreshing={Boolean(refreshing)} onRefresh={onRefresh} tintColor={colors.teal[600]} /> : undefined}
      >
        {onBack ? <ScreenHeader title={title} onBack={onBack} /> : <Text accessibilityRole="header" style={[styles.title, { color: colors.ink[900], fontFamily: getFontName(dir.locale, '700'), textAlign: dir.textAlign, writingDirection: dir.writingDirection }]}>
          {title}
        </Text>}
        {children}
      </ScrollView>
    </AquaBackground>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: sawaaSpacing.lg, gap: sawaaSpacing.bento },
  title: { fontSize: sawaaType.screenTitle.fontSize, lineHeight: sawaaType.screenTitle.lineHeight, marginBottom: sawaaSpacing.xs },
});
