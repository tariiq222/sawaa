import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check, type LucideIcon } from 'lucide-react-native';

import type { DirState } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { sawaaRadius, sawaaSpacing, sawaaType, withAlpha } from '@/theme/sawaa/tokens';
import { useBookingCell } from './useBookingCell';

interface PaymentOptionCellProps {
  label: string;
  description?: string;
  /** Leading icon; omit for options that carry their own brand mark. */
  icon?: LucideIcon | null;
  selected: boolean;
  onPress: () => void;
  accessibilityLabel: string;
  dir: DirState;
  testID?: string;
}

/**
 * One payment option inside a frost tile: an `inset` cell that turns to the
 * `selection` role (with a check) when chosen. Purely presentational; the
 * parent owns the selection state and the press handler.
 */
export function PaymentOptionCell({
  label, description, icon: Icon, selected, onPress, accessibilityLabel, dir, testID,
}: PaymentOptionCellProps) {
  const cellColors = useBookingCell();
  const c = cellColors({ selected });
  const text = { textAlign: dir.textAlign, writingDirection: dir.writingDirection } as const;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected, checked: selected }}
      style={({ pressed }) => [
        styles.cell,
        { flexDirection: dir.row, backgroundColor: c.backgroundColor, borderColor: c.borderColor },
        pressed && { opacity: 0.85 },
      ]}
    >
      {Icon ? (
        <View style={[styles.icon, { backgroundColor: withAlpha(c.foreground, 0.12) }]}>
          <Icon size={20} color={c.foreground} strokeWidth={1.75} />
        </View>
      ) : null}
      <View style={styles.mid}>
        <Text style={[styles.label, text, { fontFamily: getFontName(dir.locale, '700'), color: c.foreground }]}>
          {label}
        </Text>
        {description ? (
          <Text style={[styles.description, text, { fontFamily: getFontName(dir.locale, '400'), color: c.muted }]}>
            {description}
          </Text>
        ) : null}
      </View>
      <View style={[styles.indicator, { borderColor: selected ? c.foreground : c.muted }]}>
        {selected ? <Check size={14} color={c.foreground} strokeWidth={2.5} /> : null}
      </View>
    </Pressable>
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
  icon: {
    width: 40,
    height: 40,
    borderRadius: sawaaRadius.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indicator: { width: 22, height: 22, borderRadius: 11, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  mid: { flex: 1, minWidth: 0 },
  label: { fontSize: sawaaType.body.fontSize, lineHeight: sawaaType.body.lineHeight },
  description: { fontSize: sawaaType.caption.fontSize, lineHeight: sawaaType.caption.lineHeight },
});
