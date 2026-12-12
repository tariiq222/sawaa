import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ChevronLeft, ChevronRight, Ticket } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { HomeSectionState } from './HomeSectionState';
import { GlassSurface } from '@/theme/sawaa/GlassSurface';
import { usePackagePurchases } from '@/hooks/queries';
import { isCreditBookable } from '@/lib/package-utils';
import { summarizePackageBalance } from '@/lib/package-balance';
import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { sawaaRadius, sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';

/** Real package balance from the purchases query; renders nothing when there is no active package. */
export function PackageBalanceCard() {
  const colors = useSawaaColors();
  const dir = useDir();
  const router = useRouter();
  const { t } = useTranslation();
  const query = usePackagePurchases();
  const summary = summarizePackageBalance(query.data);

  const canBook = query.data?.some(purchase => purchase.status === 'ACTIVE' && purchase.credits.some(
    credit => isCreditBookable(credit) && credit.serviceId && credit.employeeId && credit.durationOptionId,
  ));
  const action = canBook ? t('packages.book') : '';
  const Arrow = dir.isRTL ? ChevronLeft : ChevronRight;
  const count = summary ? t('home.sessionsLeft', { count: summary.remaining }) : '';
  return (
    <HomeSectionState loading={query.isLoading} error={query.isError}
      hasData={Boolean(summary && summary.remaining > 0)} onRetry={() => { void query.refetch(); }}>
      <GlassSurface recipe="frost" radius={sawaaRadius.xl} padding={sawaaSpacing.md}
        onPress={() => router.push('/(client)/packages/purchases')}
        accessibilityLabel={`${t('home.packageBalance')}: ${count} ${action}`}>
        <View style={[styles.row, { flexDirection: dir.row }]}>
          <View style={[styles.icon, { backgroundColor: colors.teal[100] }]}>
            <Ticket size={22} color={colors.teal[700]} strokeWidth={1.75} />
          </View>
          <View style={styles.body}>
            <Text style={[styles.label, { fontFamily: getFontName(dir.locale, '700'), color: colors.ink[900], textAlign: dir.textAlign }]}>{t('home.packageBalance')}</Text>
            <Text style={[styles.count, { fontFamily: getFontName(dir.locale, '400'), color: colors.ink[700], textAlign: dir.textAlign }]}>{count}</Text>
          </View>
          {canBook ? <Text style={[styles.action, { fontFamily: getFontName(dir.locale, '600'), color: colors.teal[700],
            textAlign: dir.textAlign }]}>{action}</Text> : null}
          <Arrow size={20} color={colors.teal[700]} strokeWidth={2} />
        </View>
      </GlassSurface>
    </HomeSectionState>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', gap: 12 },
  action: { maxWidth: '38%', fontSize: sawaaType.bodySm.fontSize, lineHeight: sawaaType.bodySm.lineHeight },
  body: { flex: 1, gap: 2 },
  label: { fontSize: 16, lineHeight: sawaaType.action.lineHeight },
  count: { fontSize: sawaaType.body.fontSize, lineHeight: sawaaType.body.lineHeight },
  icon: { width: 44, height: 44, borderRadius: sawaaRadius.md, alignItems: 'center', justifyContent: 'center' },
});
