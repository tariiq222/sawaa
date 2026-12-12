import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { useBookingCell } from '@/components/features/booking/useBookingCell';
import { sawaaRadius, sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';
import { fromDateKey, getWeekDays } from '@/lib/employee-schedule';

interface WeekStripProps {
  /** Selected day as `YYYY-MM-DD`. The strip shows the Sunday to Saturday week around it. */
  selectedKey: string;
  onSelect: (key: string) => void;
  /** Pages the strip by whole weeks: -1 for the previous week, 1 for the next. */
  onShiftWeek: (direction: -1 | 1) => void;
}

/** Week day strip for the staff calendar; the selected day uses the `selection` role. */
export function WeekStrip({ selectedKey, onSelect, onShiftWeek }: WeekStripProps) {
  const colors = useSawaaColors();
  const [width, setWidth] = useState(0);
  const { fontScale } = useWindowDimensions();
  const dayWidth = Math.max(44, Math.ceil(36 * fontScale));
  const twoRows = width > 0 && width < dayWidth * 7 + sawaaSpacing.xs * 6;
  const { t } = useTranslation();
  const dir = useDir();
  const cellColors = useBookingCell();
  const locale = dir.isRTL ? 'ar-SA' : 'en-US';
  const week = useMemo(() => getWeekDays(selectedKey), [selectedKey]);
  const rows = twoRows ? [week.slice(0, 4), week.slice(4)] : [week];
  const monthLabel = fromDateKey(selectedKey).toLocaleDateString(locale, { month: 'long', year: 'numeric' });
  const Previous = dir.isRTL ? ChevronRight : ChevronLeft;
  const Next = dir.isRTL ? ChevronLeft : ChevronRight;

  return (
    <View style={styles.wrap}>
      <View style={[styles.header, { flexDirection: dir.row }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('doctor.previousWeek')}
          onPress={() => onShiftWeek(-1)}
          hitSlop={4}
          style={styles.arrow}
        >
          <Previous size={22} color={colors.ink[700]} strokeWidth={1.75} />
        </Pressable>
        <Text style={[styles.month, { color: colors.ink[900], fontFamily: getFontName(dir.locale, '700') }]}>
          {monthLabel}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('doctor.nextWeek')}
          onPress={() => onShiftWeek(1)}
          hitSlop={4}
          style={styles.arrow}
        >
          <Next size={22} color={colors.ink[700]} strokeWidth={1.75} />
        </Pressable>
      </View>
      <View
        testID="week-days"
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        style={styles.days}
      >
        {rows.map((row) => (
          <View key={row[0].key} testID="week-row" style={[styles.days, { flexDirection: dir.row }]}>
            {row.map((day) => {
              const selected = day.key === selectedKey;
              const cell = cellColors({ selected });
              const weekday = day.date.toLocaleDateString(locale, { weekday: 'short' });
              const dayNumber = day.date.toLocaleDateString(locale, { day: 'numeric' });
              return (
                <Pressable
                  key={day.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={day.date.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}
                  onPress={() => onSelect(day.key)}
                  style={[
                    styles.day,
                    {
                      backgroundColor: cell.backgroundColor,
                      borderColor: cell.borderColor,
                    },
                  ]}
                >
                  <Text
                    style={[styles.weekday, {
                      color: selected ? cell.foreground : colors.ink[700],
                      fontFamily: getFontName(dir.locale, '400'),
                    }]}
                  >
                    {weekday}
                  </Text>
                  <Text style={[styles.number, {
                    color: selected ? cell.foreground : colors.ink[900],
                    fontFamily: getFontName(dir.locale, '700'),
                  }]}
                  >
                    {dayNumber}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: sawaaSpacing.md },
  header: { alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  month: { flex: 1, textAlign: 'center', fontSize: sawaaType.subheading.fontSize, lineHeight: sawaaType.subheading.lineHeight },
  days: { gap: sawaaSpacing.xs },
  // When seven 44pt targets cannot fit, balance the week 4 + 3 instead of 6 + 1.
  day: {
    flex: 1,
    minWidth: 44,
    minHeight: 64,
    paddingHorizontal: sawaaSpacing.xs,
    paddingVertical: sawaaSpacing.sm,
    borderRadius: sawaaRadius.cell,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  weekday: { textAlign: 'center', flexShrink: 1, fontSize: sawaaType.caption.fontSize, lineHeight: sawaaType.caption.lineHeight },
  number: { fontSize: sawaaType.subheading.fontSize, lineHeight: sawaaType.subheading.lineHeight },
});
