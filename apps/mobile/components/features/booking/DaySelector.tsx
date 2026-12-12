import { localeOf } from '@/lib/session-format';
import { LocalizedHorizontalScroll } from '@/components/ui/LocalizedHorizontalScroll';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';

import { sawaaRadius, sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';
import type { DirState } from '@/hooks/useDir';
import { useBookingCell } from './useBookingCell';

interface DaySelectorProps {
  title?: string;
  days: Date[];
  dayIdx: number | null;
  /** Null while loading or after a failed probe; dates without slots cannot be selected. */
  availabilityByDate?: Record<string, boolean> | null;
  onSelect: (idx: number) => void;
  dir: DirState;
  f500: string;
  f700: string;
}

/** Horizontal strip of day cells (`inset` glass); the selected day uses the `selection` role. */
export function DaySelector({ title, days, dayIdx, availabilityByDate, onSelect, dir, f500, f700 }: DaySelectorProps) {
  const colors = useSawaaColors();
  const cellColors = useBookingCell();
  const selectedDay = days[dayIdx ?? 0];
  const locale = localeOf(dir.isRTL);
  const monthLabel = selectedDay ? new Intl.DateTimeFormat(locale, { calendar: 'gregory', month: 'short', year: 'numeric' }).format(selectedDay) : '';

  return (
    <View style={styles.wrap}>
      <View style={[styles.heading, { flexDirection: dir.row }]}>
        {title ? (
          <Text accessibilityRole="header" style={[styles.title, { fontFamily: f700, color: colors.ink[900], textAlign: dir.textAlign }]}>
            {title}
          </Text>
        ) : null}
        <Text style={[styles.month, { fontFamily: f500, color: colors.ink[500], textAlign: dir.textAlign, writingDirection: dir.writingDirection }]}>
          {monthLabel}
        </Text>
      </View>
      <LocalizedHorizontalScroll
        dir={dir}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.daysRow, { flexDirection: dir.row }]}
      >
        {days.map((d, i) => {
          const isActive = i === dayIdx;
          const otherMonth = selectedDay && selectedDay.getMonth() !== d.getMonth();
          const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          const canSelect = availabilityByDate === undefined || availabilityByDate?.[dateKey] === true;
          const c = cellColors({ selected: isActive, disabled: !canSelect });
          const dayLabel = new Intl.DateTimeFormat(locale, { calendar: 'gregory', weekday: 'short' }).format(d);
          const fullDateLabel = new Intl.DateTimeFormat(locale, { calendar: 'gregory', dateStyle: 'full' }).format(d);
          return (
            <Pressable
              key={d.toISOString()}
              onPress={() => {
                if (!canSelect) return;
                Haptics.selectionAsync();
                onSelect(i);
              }}
              disabled={!canSelect}
              accessibilityRole="radio"
              accessibilityLabel={fullDateLabel}
              accessibilityState={{ selected: isActive, disabled: !canSelect }}
              style={[
                styles.dayCell,
                { backgroundColor: c.backgroundColor, borderColor: c.borderColor },
              ]}
            >
              <Text style={[styles.dayName, { fontFamily: f500, color: c.foreground }]}>
                {dayLabel}
              </Text>
              <Text style={[styles.dayNum, { fontFamily: f700, color: c.foreground }]}>
                {dir.isRTL ? d.getDate().toLocaleString('ar-SA') : d.getDate()}
              </Text>
              {otherMonth ? (
                <Text style={[styles.dayName, { fontFamily: f500, color: c.foreground }]}>
                  {new Intl.DateTimeFormat(locale, { month: 'short', calendar: 'gregory' }).format(d)}
                </Text>
              ) : null}
              {isActive ? <Check size={14} color={c.foreground} /> : null}
            </Pressable>
          );
        })}
      </LocalizedHorizontalScroll>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: sawaaSpacing.sm },
  heading: { flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: sawaaSpacing.xs },
  title: { fontSize: 16, lineHeight: sawaaType.subheading.lineHeight },
  month: { fontSize: sawaaType.bodySm.fontSize, lineHeight: sawaaType.bodySm.lineHeight },
  daysRow: { gap: sawaaSpacing.sm },
  dayCell: {
    width: 60,
    minHeight: 56,
    paddingVertical: sawaaSpacing.sm,
    borderRadius: sawaaRadius.cell,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayName: { fontSize: sawaaType.bodySm.fontSize, lineHeight: sawaaType.caption.lineHeight, textAlign: 'center' },
  dayNum: { fontSize: sawaaType.subheading.fontSize, lineHeight: sawaaType.subheading.lineHeight, textAlign: 'center' },
});
