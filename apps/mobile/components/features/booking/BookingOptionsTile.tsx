import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Building2, ChevronLeft, ChevronRight, Video } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { sawaaRadius, sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { formatCurrencyAmount } from '@/lib/currency-display';
import type { useAppointmentTimes } from '@/features/booking/use-appointment-times';
import { useReduceMotion } from '@/hooks/useA11y';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';
import { appointmentStarts, quoteKey, type QuotedSlot } from '@/features/booking/appointment-starts';
import type { PractitionerBookingOption } from '@/features/booking/booking-options';
import { TimeSlotsGrid } from './TimeSlotsGrid';
import { BookingAmount } from './BookingAmount';
import { BookingTile } from './BookingTile';
import { Skeleton } from '@/components/ui/Skeleton';

const ARABIC_INDIC_ZERO = 0x0660;

/** True when the label already states the duration in Latin or Arabic-Indic digits. */
function repeatsDuration(label: string, durationMins: number): boolean {
  const latin = label.replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - ARABIC_INDIC_ZERO));
  return new RegExp(`(^|\\D)${durationMins}(\\D|$)`).test(latin);
}

interface Props {
  groups: ReturnType<typeof useAppointmentTimes>['groups'];
  incomplete: boolean;
  onSelectTime: () => void;
  showPrice?: boolean;
  showDuration?: boolean;
  onReview: (offer: QuotedSlot) => void;
}

const LIMIT = 6;

function choicePrompt(offers: QuotedSlot[], showDuration: boolean) {
  if (offers.length === 1) return 'booking.reviewOption';
  const modes = new Set(offers.map(item => item.option.deliveryType));
  const durations = new Set(offers.map(item => item.option.durationMins));
  if (!showDuration) return modes.size > 1 ? 'booking.chooseMode' : 'booking.chooseSessionOption';
  if (modes.size === 1 && durations.size > 1) return 'booking.chooseDuration';
  if (modes.size > 1 && durations.size === 1) return 'booking.chooseMode';
  return modes.size > 1 ? 'booking.chooseQuote' : 'booking.chooseSessionOption';
}

export function BookingOptionsTile({ groups, incomplete, onSelectTime, onReview, showPrice = true, showDuration = true }: Props) {
  const { t } = useTranslation();
  const dir = useDir();
  const colors = useSawaaColors();
  const reduced = useReduceMotion();
  const [expanded, setExpanded] = useState(false);
  const [instant, setInstant] = useState<number>();
  const starts = appointmentStarts(groups.filter(group => !group.failed && !group.loading));
  const loading = groups.some(group => group.loading);
  if (loading && !starts.length) return <BookingTile><Skeleton height={90} radius={sawaaRadius.cell} /></BookingTile>;
  if (!starts.length) return null;

  // Late results may insert earlier times ahead of the selected one.
  const showAll = expanded || starts.findIndex(start => start.instant === instant) >= LIMIT;
  const visible = showAll ? starts : starts.slice(0, LIMIT);
  const selected = visible.find(start => start.instant === instant);
  const unique = new Map<string, QuotedSlot>();
  for (const start of selected ? [selected] : starts) {
    for (const offer of start.offers) unique.set(quoteKey(offer.option), offer);
  }
  const offers = [...unique.values()].sort((a, b) => a.option.durationMins - b.option.durationMins);
  const modeLabel = (option: PractitionerBookingOption) => t(option.deliveryType === 'ONLINE' ? 'booking.online' : 'booking.inPerson');
  const describe = (option: PractitionerBookingOption) => {
    const count = dir.isRTL ? option.durationMins.toLocaleString('ar-SA') : String(option.durationMins);
    const minutes = t('booking.minutes', { count });
    const price = showPrice ? formatCurrencyAmount(option.price, option.currency, dir.isRTL) : '';
    const labelText = option.label && !repeatsDuration(option.label, option.durationMins) ? option.label : '';
    const detail = [showDuration ? minutes : '', labelText].filter(Boolean).join(' · ');
    return { detail, price, label: [modeLabel(option), detail, price].filter(Boolean).join(dir.isRTL ? '، ' : ', ') };
  };
  const font = getFontName(dir.locale, '600');
  const text = { textAlign: dir.textAlign, writingDirection: dir.writingDirection, fontFamily: font, color: colors.ink[900] } as const;
  const row = { flexDirection: dir.row } as const;
  const Forward = dir.isRTL ? ChevronLeft : ChevronRight;
  return (
    <BookingTile>
      <TimeSlotsGrid
        slots={visible.map(start => start.offers[0].slot)}
        loading={false} error={null}
        selectedIdx={selected ? visible.indexOf(selected) : null}
        reviewLabel={index => {
          const choices = visible[index].offers;
          return choices.length === 1 ? describe(choices[0].option).label : t(choicePrompt(choices, showDuration));
        }}
        onSelect={index => {
          const start = visible[index];
          if (start.offers.length === 1 && !incomplete) onReview(start.offers[0]);
          else {
            onSelectTime();
            setInstant(start.instant);
          }
        }}
        dir={dir} f500={getFontName(dir.locale, '500')} f600={font} reduceMotion={reduced}
      />
      {starts.length > LIMIT ? (
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: showAll }}
          onPress={() => { if (showAll && visible.findIndex(s => s.instant === instant) >= LIMIT) setInstant(undefined); setExpanded(!showAll); }}
          style={styles.toggle}>
          <Text style={{ color: colors.teal[700], fontFamily: font }}>{t(showAll ? 'booking.lessTimes' : 'booking.moreTimes')}</Text>
        </Pressable>
      ) : null}
      {selected ? (
        <Text accessibilityLiveRegion="polite" style={[styles.heading, text]}>
          {t(choicePrompt(offers, showDuration))}
        </Text>
      ) : null}
      {(['IN_PERSON', 'ONLINE'] as const).map(mode => {
        const items = offers.filter(item => item.option.deliveryType === mode);
        if (!items.length) return null;
        const Icon = mode === 'ONLINE' ? Video : Building2;
        return (
          <View key={mode} style={[styles.group, { borderColor: colors.teal[200] }]}>
            <View style={[styles.line, row]}>
              <Icon color={colors.teal[700]} size={19} strokeWidth={1.75} />
              <Text style={[styles.heading, text]}>{modeLabel(items[0].option)}</Text>
            </View>
            {items.map((offer, index) => {
              const { detail, price, label } = describe(offer.option);
              if (!selected && !detail && !price) return null;
              const duplicate = selected && items.some(other => other !== offer && describe(other.option).label === label);
              const ordinal = duplicate ? t('booking.optionNumber', { number: index + 1 }) : '';
              const caption = [detail, ordinal].filter(Boolean).join(' · ') || (!price ? t('booking.reviewOption') : '');
              const content = (
                <>
                  <Text style={[styles.detail, text]}>{caption}</Text>
                  {price ? <BookingAmount amount={offer.option.price} currency={offer.option.currency}
                    style={text} size={sawaaType.bodySm.fontSize} /> : null}
                </>
              );
              return selected ? (
                <Pressable key={quoteKey(offer.option)} accessibilityRole="button" accessibilityLabel={[label, ordinal].filter(Boolean).join(', ')}
                  style={({ pressed }) => [styles.line, row, styles.choice,
                    { backgroundColor: pressed ? colors.teal[100] : colors.teal[50] }]}
                  onPress={() => onReview(offer)}>
                  {content}
                  <Forward size={17} color={colors.teal[700]} />
                </Pressable>
              ) : <View key={quoteKey(offer.option)} style={[styles.line, row]}>{content}</View>;
            })}
          </View>
        );
      })}
    </BookingTile>
  );
}

const styles = StyleSheet.create({
  group: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: sawaaSpacing.sm, gap: sawaaSpacing.sm },
  line: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: sawaaSpacing.sm },
  heading: { fontSize: 16, lineHeight: 24 },
  detail: { flexGrow: 1, flexBasis: 100, fontSize: sawaaType.body.fontSize, lineHeight: 22 },
  choice: { minHeight: 48, paddingHorizontal: sawaaSpacing.md, paddingVertical: sawaaSpacing.sm, borderRadius: sawaaRadius.cell },
  toggle: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
