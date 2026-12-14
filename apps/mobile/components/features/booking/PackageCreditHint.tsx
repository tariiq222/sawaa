import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Glass } from '@/theme/components/Glass';
import { AppButton } from '@/components/ui/AppButton';
import { sawaaRadius, sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';
import { usePackagePurchases } from '@/hooks/queries';
import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { matchingPackageCredits, type CreditBookingTarget } from '@/lib/package-balance';

interface Props {
  target: CreditBookingTarget;
  disabled: boolean;
  onConfirm: (creditId: string) => void;
}

export function PackageCreditHint({ target, disabled, onConfirm }: Props) {
  const { t } = useTranslation();
  const dir = useDir();
  const colors = useSawaaColors();
  const purchases = usePackagePurchases();
  const matches = matchingPackageCredits(purchases.data, target);
  if (purchases.isError || !matches.length) return null;
  const text = { textAlign: dir.textAlign, writingDirection: dir.writingDirection };
  return (
    <Glass recipe="frost" radius={sawaaRadius.tile} padding={sawaaSpacing.lg} style={styles.group}>
      <Text style={[styles.hint, text, { fontFamily: getFontName(dir.locale, '400'), color: colors.ink[700] }]}>
        {t('booking.creditExplanation')}
      </Text>
      {matches.map(({ purchase, credit }) => {
        const name = (dir.isRTL ? purchase.packageNameAr : purchase.packageNameEn) || purchase.packageNameAr;
        const count = t('home.sessionsLeft', { count: credit.remaining });
        return (
          <View key={credit.id} style={styles.group}>
            <View style={[styles.row, { flexDirection: dir.row }]}>
              <Text style={[styles.name, text, { fontFamily: getFontName(dir.locale, '700'), color: colors.ink[900] }]}>{name}</Text>
              <Text style={[styles.hint, text, { fontFamily: getFontName(dir.locale, '600'), color: colors.teal[700] }]}>{count}</Text>
            </View>
            <AppButton label={t('booking.confirmWithPackageCredit')} disabled={disabled || purchases.isFetching}
              accessibilityLabel={[t('booking.confirmWithPackageCredit'), name, count].join(dir.isRTL ? '، ' : ', ')}
              onPress={() => onConfirm(credit.id)} />
          </View>
        );
      })}
    </Glass>
  );
}

const styles = StyleSheet.create({
  group: { gap: sawaaSpacing.md },
  row: { alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between', gap: sawaaSpacing.sm },
  name: { fontSize: sawaaType.body.fontSize, lineHeight: sawaaType.body.lineHeight, flexShrink: 1 },
  hint: { fontSize: sawaaType.bodySm.fontSize, lineHeight: sawaaType.bodySm.lineHeight },
});
