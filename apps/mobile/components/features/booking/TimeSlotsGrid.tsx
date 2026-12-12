import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatTimeOfDay } from '@/lib/session-format';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, FadeInDown } from 'react-native-reanimated';
import { Check } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';

import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';
import { sawaaRadius, sawaaSpacing, sawaaType, withAlpha } from '@/theme/sawaa/tokens';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import type { DirState } from '@/hooks/useDir';
import { useBookingCell } from './useBookingCell';

export interface Slot {
  startTime: string;
  endTime: string;
}

export function formatTime(iso: string, isRTL: boolean): string {
  return formatTimeOfDay(iso, isRTL) ?? '—';
}

export function slotGridLayout(width: number, fontScale: number): { columns: number; cellWidth: number } {
  const available = Math.max(0, width);
  const desired = fontScale >= 1.5 ? 2 : 3;
  const columns = Math.max(1, Math.min(desired, Math.floor((available + sawaaSpacing.sm) / (88 + sawaaSpacing.sm))));
  return { columns, cellWidth: Math.max(0, (available - (columns - 1) * sawaaSpacing.sm) / columns) };
}

const SKELETON_SLOTS = 6;
const SLOT_SKELETON_HEIGHT = 44;

interface TimeSlotsGridProps {
  loading: boolean;
  error: string | null;
  slots: Slot[];
  selectedIdx: number | null;
  onSelect: (idx: number) => void;
  dir: DirState;
  f500: string;
  f600: string;
  reviewLabel?: string | ((index: number) => string);
  reduceMotion?: boolean;
  onRetry?: () => void;
}

export function TimeSlotsGrid({
  loading,
  error,
  slots,
  selectedIdx,
  onSelect,
  dir,
  f600,
  reviewLabel,
  reduceMotion = false,
  onRetry,
}: TimeSlotsGridProps) {
  const { t } = useTranslation();
  const { width: windowWidth, fontScale } = useWindowDimensions();
  const [width, setWidth] = useState(Math.max(0, windowWidth - 2 * (sawaaSpacing.lg + sawaaSpacing.md)));
  const colors = useSawaaColors();
  const layout = slotGridLayout(width, fontScale);
  const cellWidth = reviewLabel && slots.length > 0 && slots.length < layout.columns
    ? (width - (slots.length - 1) * sawaaSpacing.sm) / slots.length : layout.cellWidth;
  const onLayout = (event: import('react-native').LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);
  const cellColors = useBookingCell();
  if (loading) {
    return (
      <View onLayout={onLayout} style={[styles.slotsGrid, { flexDirection: dir.row }]}>
        {Array.from({ length: SKELETON_SLOTS }).map((_, i) => (
          <View key={i} style={{ width: cellWidth }}>
            <Skeleton height={SLOT_SKELETON_HEIGHT} radius={sawaaRadius.pill} />
          </View>
        ))}
      </View>
    );
  }

  if (error) {
    return (
      <EmptyState
        icon="cloud-offline-outline"
        tone="danger"
        title={error}
        actionLabel={onRetry ? t('common.retry') : undefined}
        onAction={onRetry}
      />
    );
  }

  if (slots.length === 0) {
    return (
      <EmptyState
        icon="calendar-outline"
        title={t('booking.noSlotsForDay')}
        description={t('booking.chooseAnotherDay')}
      />
    );
  }

  return (
    <Animated.View
      onLayout={onLayout}
      entering={reduceMotion || reviewLabel ? undefined : FadeInDown.delay(80).duration(500).easing(Easing.out(Easing.cubic))}
      style={[styles.slotsGrid, { flexDirection: dir.row }]}
    >
      {slots.map((s, i) => {
        const isSelected = selectedIdx === i;
        const c = cellColors({ selected: isSelected });
        return (
          <Pressable
            key={s.startTime}
            onPress={() => {
              Haptics.selectionAsync();
              onSelect(i);
            }}
            style={({ pressed }) => [styles.slot, {
              width: cellWidth,
              backgroundColor: pressed && reviewLabel && !isSelected ? colors.teal[100] : c.backgroundColor,
              borderColor: reviewLabel ? withAlpha(colors.teal[600], 0.38) : c.borderColor,
            }]}
            accessibilityRole={reviewLabel ? 'button' : 'radio'}
            accessibilityLabel={reviewLabel
              ? `${formatTime(s.startTime, dir.isRTL)}, ${typeof reviewLabel === 'function' ? reviewLabel(i) : reviewLabel}`
              : t('booking.slotTime', { time: formatTime(s.startTime, dir.isRTL) })}
            accessibilityState={reviewLabel && selectedIdx == null ? undefined : { selected: isSelected }}
          >
            <Text
              style={[styles.slotText, {
                fontFamily: f600,
                color: reviewLabel && !isSelected ? colors.teal[700] : c.foreground,
              }]}
            >
              {formatTime(s.startTime, dir.isRTL)}
            </Text>
            {isSelected ? <Check size={14} color={c.foreground} /> : null}
          </Pressable>
        );
      })}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  slotsGrid: { flexWrap: 'wrap', gap: sawaaSpacing.sm },
  slot: {
    minHeight: 44,
    paddingHorizontal: sawaaSpacing.sm,
    paddingVertical: sawaaSpacing.sm,
    borderRadius: sawaaRadius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotText: {
    flexShrink: 1,
    fontSize: sawaaType.body.fontSize,
    lineHeight: sawaaType.body.lineHeight,
    textAlign: 'center',
  },
});
