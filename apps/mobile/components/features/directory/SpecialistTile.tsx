import React, { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { Tile } from '@/components/ui/Tile';
import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { formatCurrencyAmount } from '@/lib/currency-display';
import { getSawaaRoles, sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';
import { useTheme } from '@/theme/useTheme';
import type { PublicEmployeeItem } from '@/services/client/employees';
import { InitialsDisc } from './InitialsDisc';
import { therapistDisplay } from './TherapistCard';

export function SpecialistTile({ person, onPress, compact = false }: { person: PublicEmployeeItem; onPress: () => void; compact?: boolean }) {
  const { t } = useTranslation();
  const dir = useDir();
  const colors = useSawaaColors();
  const roles = getSawaaRoles(useTheme().scheme);
  const [failed, setFailed] = useState<string>();
  const uri = person.publicImageUrl?.trim();
  const { name: displayName, specialty, subtitle } = therapistDisplay(person, dir.isRTL, t('therapists.unknownName'));
  const name = displayName.replace(/^([أد])\.([^\s])/, '$1. $2');
  const focus = specialty || subtitle;
  const price = !compact && person.minServicePrice != null && person.minServicePrice > 0
    ? t('therapists.fromPrice', { price: formatCurrencyAmount(person.minServicePrice, 'SAR', dir.isRTL) }) : null;
  const text = { textAlign: dir.textAlign, writingDirection: dir.writingDirection };
  const Forward = dir.isRTL ? ChevronLeft : ChevronRight;
  return (
    <Tile padding={0} style={styles.card} onPress={onPress} testID={'therapist-' + person.id}
      accessibilityHint={t('therapists.viewProfile')}
      accessibilityLabel={[name, focus, price].filter(Boolean).join(dir.isRTL ? '، ' : ', ')}>
      <View style={[styles.portrait, { backgroundColor: roles.surfaceLow }]}>
        {uri && uri !== failed ? (
          <Image source={{ uri }} resizeMode="contain" style={styles.photo}
            onError={() => setFailed(uri)} accessible={false} />
        ) : <InitialsDisc name={name} size={84} />}
      </View>
      <View style={[styles.body, compact && styles.compactBody]}>
        <Text style={[styles.name, text, { fontFamily: getFontName(dir.locale, '700'), color: colors.ink[900] }]}>{name}</Text>
        {focus ? <Text style={[styles.specialty, text, { fontFamily: getFontName(dir.locale, '400'), color: colors.ink[700] }]}>{focus}</Text> : null}
        {!compact ? <View style={[styles.link, { flexDirection: dir.row }]}>
          <Text style={[styles.action, text, { fontFamily: getFontName(dir.locale, '600'), color: colors.teal[700] }]}>
            {price ?? t('therapists.viewProfile')}
          </Text>
          <Forward size={16} color={colors.teal[700]} strokeWidth={2} />
        </View> : null}
      </View>
    </Tile>
  );
}

const styles = StyleSheet.create({
  card: { flexGrow: 1, minWidth: 0 },
  portrait: { width: '100%', aspectRatio: 3 / 2, alignItems: 'center', justifyContent: 'center' },
  photo: { width: '100%', height: '100%' },
  body: { flexGrow: 1, padding: sawaaSpacing.md, gap: 3 },
  compactBody: { paddingVertical: sawaaSpacing.sm },
  name: { fontSize: 16, lineHeight: 23 },
  specialty: { fontSize: sawaaType.bodySm.fontSize, lineHeight: sawaaType.bodySm.lineHeight },
  link: { marginTop: 'auto', paddingTop: sawaaSpacing.sm, alignItems: 'center', justifyContent: 'space-between', gap: 2 },
  action: { flexShrink: 1, fontSize: sawaaType.bodySm.fontSize, lineHeight: sawaaType.bodySm.lineHeight },
});
