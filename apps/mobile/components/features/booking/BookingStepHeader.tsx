import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StepIndicator } from '@/components/ui/StepIndicator';
import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { sawaaRadius, sawaaSpacing, sawaaType, withAlpha } from '@/theme/sawaa/tokens';
import { useSawaaColors } from '@/theme/sawaa/useSawaaColors';

/** Where a booking screen sits in the service / time / confirm flow. */
export type BookingPhase = 'service' | 'time' | 'confirm';

const PHASE_INDEX: Record<BookingPhase, number> = { service: 0, time: 1, confirm: 2 };

interface BookingStepHeaderProps {
  /** 1-based step within the booking flow. */
  step: number;
  total: number;
  title: string;
  onBack: () => void;
  /**
   * When set, the header shows the three named steps (service, time, confirm)
   * instead of the numbered progress bar. Other flows (packages, groups,
   * therapist list) leave it out and keep the numbered bar.
   */
  phase?: BookingPhase;
}

/** Booking-wizard header: back + title, then the named step indicator or the numbered progress bar. */
export function BookingStepHeader({ step, total, title, onBack, phase }: BookingStepHeaderProps) {
  const colors = useSawaaColors();
  const { t } = useTranslation();
  const dir = useDir();
  const fmt = (n: number) => (dir.isRTL ? n.toLocaleString('ar-SA') : String(n));
  const stepText = t('booking.stepOf', { step: fmt(step), total: fmt(total) });

  if (phase) {
    return (
      <View style={{ gap: sawaaSpacing.flow }}>
        <ScreenHeader title={title} onBack={onBack} />
        <StepIndicator
          labels={[t('booking.service'), t('booking.time'), t('booking.stepConfirm')]}
          current={PHASE_INDEX[phase]}
        />
      </View>
    );
  }

  return (
    <View style={{ gap: sawaaSpacing.md }}>
      <ScreenHeader title={title} onBack={onBack} />
      <View
        style={[styles.segments, { flexDirection: dir.row }]}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 1, max: total, now: step }}
      >
        {Array.from({ length: total }, (_, i) => (
          <View
            key={i}
            style={[styles.segment, { backgroundColor: i < step ? colors.teal[700] : withAlpha(colors.teal[700], 0.14) }]}
          />
        ))}
      </View>
      <Text
        style={[styles.label, {
          color: colors.ink[500],
          fontFamily: getFontName(dir.locale, '500'),
          textAlign: dir.textAlign,
          writingDirection: dir.writingDirection,
        }]}
      >
        {stepText}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  segments: { gap: 8 },
  segment: { flex: 1, height: 4, borderRadius: sawaaRadius.pill },
  label: { fontSize: sawaaType.caption.fontSize + 1, lineHeight: sawaaType.caption.lineHeight + 2 },
});
