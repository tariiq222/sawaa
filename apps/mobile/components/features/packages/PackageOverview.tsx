import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react-native';

import { SectionHeader } from '@/components/ui/SectionHeader';
import { useDir } from '@/hooks/useDir';
import { formatCurrencyAmount } from '@/lib/currency-display';
import { packageGrossHalalas, packageVatHalalas, packageVatRate } from '@/lib/package-vat';
import type { ClientPackageFamily } from '@/services/client/packages';
import { Tile } from '@/components/ui/Tile';
import { getFontName } from '@/theme/fonts';
import { useBookingCell } from '@/components/features/booking/useBookingCell';
import { sawaaRadius, sawaaSpacing, sawaaType, withAlpha } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';

interface PackageOverviewProps {
  family: ClientPackageFamily;
  /** The chosen option; only used when the family offers more than one. */
  selectedOptionId?: string;
  onSelectOption?: (optionId: string) => void;
}

/**
 * Package overview: image, name and description, how a package works, then
 * every option with its price, VAT note, session count and what each session
 * group contains (service, practitioner, durations). With more than one option
 * and an `onSelectOption` handler the options render as selectable radios.
 */
export function PackageOverview({ family, selectedOptionId, onSelectOption }: PackageOverviewProps) {
  const { t } = useTranslation();
  const dir = useDir();
  const colors = useSawaaColors();
  const cellColors = useBookingCell();
  const f400 = getFontName(dir.locale, '400');
  const f600 = getFontName(dir.locale, '600');
  const f700 = getFontName(dir.locale, '700');
  const vatRate = packageVatRate(family);
  const localName = (candidate: { nameAr: string; nameEn?: string | null }) => (dir.isRTL ? candidate.nameAr : candidate.nameEn ?? candidate.nameAr);
  const description = (dir.isRTL ? family.descriptionAr : family.descriptionEn ?? family.descriptionAr)?.trim();
  const summarize = (sessions: readonly { durationMins: number; deliveryType: string }[], showCount: boolean) => {
    const counts = new Map<string, number>();
    for (const session of sessions) {
      const delivery = t(session.deliveryType === 'ONLINE' ? 'packages.online' : 'packages.inPerson');
      const label = session.durationMins > 0
        ? t('packages.durationMinutes', { minutes: session.durationMins, delivery }) : delivery;
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    const details = Array.from(counts, ([label, count]) => counts.size > 1 && count > 1 ? `${count} × ${label}` : label)
      .join(dir.isRTL ? '، ' : ', ');
    return showCount ? [t('packages.sessionCount', { count: sessions.length }), details].filter(Boolean).join(' · ') : details;
  };
  const selectable = family.options.length > 1 && Boolean(onSelectOption);

  return (
    <View style={styles.wrap}>
      <Tile variant="glass" style={styles.hero}>
        {family.imageUrl ? <Image source={{ uri: family.imageUrl }} resizeMode="cover" style={styles.image} /> : null}
        <Text style={[styles.title, { color: colors.ink[900], fontFamily: f700, textAlign: dir.textAlign }]}>{localName(family)}</Text>
        {description ? (
          <Text style={[styles.body, { color: colors.ink[700], fontFamily: f400, textAlign: dir.textAlign }]}>{description}</Text>
        ) : null}
        <Text style={[styles.hint, { color: colors.ink[500], fontFamily: f400, textAlign: dir.textAlign }]}>{t('packages.intro')}</Text>
      </Tile>

      <Tile variant="glass" style={styles.options}>
      <SectionHeader title={t(family.options.length > 1 ? 'packages.optionsTitle' : 'packages.optionTitle')} />
      {family.options.map((option) => {
        const net = option.price.finalPrice;
        const groups = option.displayGroups?.length ? option.displayGroups : (option.groups ?? []).map((group) => ({
          key: group.key,
          label: group.label,
          serviceNameAr: '',
          serviceNameEn: null,
          employeeName: '',
          sessions: group.sessions.map((session, position) => ({ position, durationMins: 0, deliveryType: session.deliveryType })),
        }));
        const selected = selectable && option.id === selectedOptionId;
        const cell = cellColors({ selected });
        const ink = selected ? cell.foreground : colors.ink[900];
        const soft = selected ? cell.foreground : colors.ink[700];
        const price = selected ? cell.foreground : colors.teal[700];
        const rule = selected ? withAlpha(cell.foreground, 0.3) : colors.ink[400];
        const Wrapper = selectable ? Pressable : View;
        return (
          <Wrapper
            key={option.id}
            testID={`package-option-${option.id}`}
            style={[styles.option, { backgroundColor: cell.backgroundColor, borderColor: cell.borderColor }]}
            {...(selectable ? {
              onPress: () => onSelectOption?.(option.id),
              accessibilityLabel: localName(option),
              accessibilityRole: 'radio' as const,
              accessibilityState: { selected },
            } : {})}
          >
            <View style={[styles.optionRow, { flexDirection: dir.row }]}>
              <Text style={[styles.optionName, { color: ink, fontFamily: f700, textAlign: dir.textAlign }]}>{localName(option)}</Text>
              <Text style={[styles.optionPrice, { color: price, fontFamily: f700 }]}>{formatCurrencyAmount(packageGrossHalalas(net, vatRate), 'SAR', dir.isRTL)}</Text>
            </View>
            {vatRate > 0 ? (
              <Text style={[styles.meta, { color: soft, fontFamily: f400, textAlign: dir.textAlign }]}>
                {t('packages.vatIncluded')} · {t('packages.vatBreakdown', {
                  net: formatCurrencyAmount(net, 'SAR', dir.isRTL),
                  vat: formatCurrencyAmount(packageVatHalalas(net, vatRate), 'SAR', dir.isRTL),
                })}
              </Text>
            ) : null}
            <View style={[styles.check, { flexDirection: dir.row }]}>
              <Check size={18} color={price} strokeWidth={2.25} />
              <Text style={[styles.meta, { flex: 1, color: ink, fontFamily: f400, textAlign: dir.textAlign }]}>{t('packages.sessionCount', { count: option.sessionCount })}</Text>
            </View>
            {groups.map((group) => (
              <View key={group.key} style={[styles.group, { borderTopColor: rule }]}>
                <Text style={[styles.meta, { color: soft, fontFamily: f600, textAlign: dir.textAlign }]}>
                  {group.label || t('packages.groupLabel', { key: group.key })}
                </Text>
                <Text style={[styles.meta, { color: soft, fontFamily: f400, textAlign: dir.textAlign }]}>
                  {group.serviceNameAr || group.serviceNameEn
                    ? t('packages.groupComposition', {
                      service: dir.isRTL ? group.serviceNameAr : group.serviceNameEn ?? group.serviceNameAr,
                      practitioner: group.employeeName,
                      durations: summarize(group.sessions, groups.length > 1),
                    })
                    : summarize(group.sessions, groups.length > 1)}
                </Text>
              </View>
            ))}
          </Wrapper>
        );
      })}
      </Tile>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: sawaaSpacing.flow },
  hero: { gap: sawaaSpacing.sm },
  options: { gap: sawaaSpacing.flow },
  image: { width: '100%', height: 160, borderRadius: sawaaRadius.cell, marginBottom: sawaaSpacing.xs },
  title: { fontSize: sawaaType.heading.fontSize, lineHeight: sawaaType.heading.lineHeight },
  body: { fontSize: sawaaType.body.fontSize, lineHeight: sawaaType.body.lineHeight },
  hint: { fontSize: sawaaType.bodySm.fontSize, lineHeight: sawaaType.bodySm.lineHeight },
  option: { gap: sawaaSpacing.sm, padding: sawaaSpacing.md, borderRadius: sawaaRadius.cell, borderWidth: 1 },
  optionRow: { alignItems: 'center', justifyContent: 'space-between', gap: sawaaSpacing.md },
  optionName: { flex: 1, minWidth: 0, fontSize: sawaaType.subheading.fontSize, lineHeight: sawaaType.subheading.lineHeight },
  optionPrice: { fontSize: sawaaType.subheading.fontSize, lineHeight: sawaaType.subheading.lineHeight },
  meta: { fontSize: sawaaType.bodySm.fontSize, lineHeight: sawaaType.bodySm.lineHeight },
  check: { alignItems: 'center', gap: 8 },
  group: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: sawaaSpacing.sm, gap: 2 },
});
