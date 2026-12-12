import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Building2, Check, Video } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { sawaaRadius, sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import type { PractitionerBookingOption } from '@/features/booking/booking-options';
import { BookingTile } from './BookingTile';
import { useBookingCell } from './useBookingCell';

const ARABIC_INDIC_ZERO = 0x0660;

/** True when the label already states the duration in Latin or Arabic-Indic digits. */
function repeatsDuration(label: string, durationMins: number): boolean {
  const latin = label.replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - ARABIC_INDIC_ZERO));
  return new RegExp(`(^|\\D)${durationMins}(\\D|$)`).test(latin);
}

interface BookingOptionsTileProps {
  options: PractitionerBookingOption[];
  selected: PractitionerBookingOption | null;
  onChoose: (option: PractitionerBookingOption) => void;
  formatMoney: (halalas: number, currency: string) => string;
}

/** Frost tile listing the priced visit options as radio cells; the chosen one uses the `selection` role. */
export function BookingOptionsTile({ options, selected, onChoose, formatMoney }: BookingOptionsTileProps) {
  const { t } = useTranslation();
  const dir = useDir();
  const cellColors = useBookingCell();
  const f400 = getFontName(dir.locale, '400');
  const f600 = getFontName(dir.locale, '600');
  const f700 = getFontName(dir.locale, '700');
  const text = { textAlign: dir.textAlign, writingDirection: dir.writingDirection } as const;

  const descFor = (opt: PractitionerBookingOption) => {
    const count = dir.isRTL ? opt.durationMins.toLocaleString('ar-SA') : String(opt.durationMins);
    const mins = t('booking.minutes', { count });
    // The backend label often just repeats the duration («60 دقيقة»); only show it when it adds something.
    return opt.label && !repeatsDuration(opt.label, opt.durationMins) ? `${mins} · ${opt.label}` : mins;
  };

  return (
    <BookingTile title={t('booking.visitType')}>
      {options.map((opt, i) => {
        const Icon = opt.deliveryType === 'ONLINE' ? Video : Building2;
        const isSelected = selected?.durationOptionId === opt.durationOptionId
          && selected?.deliveryType === opt.deliveryType
          && selected?.durationMins === opt.durationMins;
        const c = cellColors({ selected: isSelected });
        return (
          <Pressable
            key={`${opt.durationOptionId}-${opt.deliveryType}-${i}`}
            onPress={() => onChoose(opt)}
            accessibilityRole="radio"
            accessibilityState={{ selected: isSelected }}
            style={[styles.cell, { flexDirection: dir.row, backgroundColor: c.backgroundColor, borderColor: c.borderColor }]}
          >
            <Icon size={22} strokeWidth={1.75} color={c.foreground} />
            <View style={styles.mid}>
              <Text style={[styles.label, text, { fontFamily: f700, color: c.foreground }]}>
                {t(opt.deliveryType === 'ONLINE' ? 'booking.online' : 'booking.inPerson')}
              </Text>
              <Text style={[styles.desc, text, { fontFamily: f400, color: c.muted }]}>{descFor(opt)}</Text>
            </View>
            <Text style={[styles.price, { fontFamily: f600, color: c.foreground }]}>
              {formatMoney(opt.price, opt.currency)}
            </Text>
            {isSelected ? <Check size={16} color={c.foreground} strokeWidth={2.5} /> : null}
          </Pressable>
        );
      })}
    </BookingTile>
  );
}

const styles = StyleSheet.create({
  cell: {
    minHeight: 56,
    paddingHorizontal: sawaaSpacing.md,
    paddingVertical: sawaaSpacing.sm,
    borderRadius: sawaaRadius.cell,
    borderWidth: 1,
    alignItems: 'center',
    gap: sawaaSpacing.md,
  },
  mid: { flex: 1, minWidth: 0 },
  label: { fontSize: sawaaType.body.fontSize, lineHeight: sawaaType.body.lineHeight },
  desc: { fontSize: sawaaType.caption.fontSize, lineHeight: sawaaType.caption.lineHeight },
  price: {
    fontSize: sawaaType.body.fontSize,
    lineHeight: sawaaType.body.lineHeight,
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
  },
});
