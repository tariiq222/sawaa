import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';
import Animated, { Easing, FadeInDown } from 'react-native-reanimated';
import { Banknote, Building2, CreditCard, type LucideIcon } from 'lucide-react-native';

import { Glass } from '@/theme/components/Glass';
import { sawaaRadius, sawaaSpacing } from '@/theme/sawaa/tokens';
import type { DirState } from '@/hooks/useDir';
import { useReduceMotion } from '@/hooks/useA11y';
import type { BookingPaymentMethod } from '@/features/booking/use-booking-payment';
import { PaymentOptionCell } from './PaymentOptionCell';

const META: Record<BookingPaymentMethod, { icon: LucideIcon | null; label: string; description: string }> = {
  card: { icon: CreditCard, label: 'nativePayment.cards', description: 'nativePayment.cardNetworks' },
  apple_pay: { icon: null, label: 'payment.applePay', description: 'payment.oneTouch' },
  bank_transfer: { icon: Banknote, label: 'payment.bankTransferLabel', description: 'payment.transferReceiptDescription' },
  at_center: { icon: Building2, label: 'payment.atCenter', description: 'payment.atCenterDescription' },
};

interface PaymentMethodsProps {
  methods: BookingPaymentMethod[];
  selected: BookingPaymentMethod;
  onSelect: (method: BookingPaymentMethod) => void;
  dir: DirState;
}

/** Payment-method chooser for the new booking review step: one frost tile of option cells. */
export function PaymentMethods({ methods, selected, onSelect, dir }: PaymentMethodsProps) {
  const { t } = useTranslation();
  const reduceMotion = useReduceMotion();

  if (methods.length === 0) return null;

  return (
    <Glass recipe="frost" radius={sawaaRadius.tile} padding={sawaaSpacing.md} style={styles.tile}>
      {methods.map((key, i) => {
        const meta = META[key];
        return (
          <Animated.View
            key={key}
            entering={reduceMotion ? undefined : FadeInDown.delay(160 + i * 80).duration(700).easing(Easing.out(Easing.cubic))}
          >
            <PaymentOptionCell
              label={t(meta.label)}
              description={t(meta.description)}
              icon={meta.icon}
              selected={selected === key}
              onPress={() => onSelect(key)}
              accessibilityLabel={t(meta.label)}
              dir={dir}
            />
          </Animated.View>
        );
      })}
    </Glass>
  );
}

const styles = StyleSheet.create({
  tile: { gap: sawaaSpacing.flow },
});
