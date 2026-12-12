import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { BankTransferAccount } from '@sawaa/shared';

import { sawaaRadius, sawaaSpacing, sawaaType } from '@/theme/sawaa/tokens';
import { InfoRows } from '@/components/ui/InfoRows';
import { Landmark, Hash, UserRound, Wallet, CreditCard, Check } from 'lucide-react-native';
import { Glass } from '@/theme/components/Glass';
import { useDir } from '@/hooks/useDir';
import { getFontName } from '@/theme/fonts';
import { useBookingCell } from './useBookingCell';

interface BankTransferAccountDetailsProps {
  accounts: BankTransferAccount[];
  selectedAccountId: string | null;
  onSelectAccount: (id: string) => void;
  amountLabel: string;
}

export function BankTransferAccountDetails({
  accounts,
  selectedAccountId,
  onSelectAccount,
  amountLabel,
}: BankTransferAccountDetailsProps) {
  const { t } = useTranslation();
  const dir = useDir();
  const f500 = getFontName(dir.locale, '500');
  const cellColors = useBookingCell();
  const selected = accounts.find((account) => account.id === selectedAccountId) ?? accounts[0];
  if (!selected) return null;

  const details = [
    { icon: CreditCard, key: 'label', label: t('payment.bankAccountLabel'), value: selected.label },
    { icon: Landmark, key: 'bank', label: t('payment.bankName'), value: selected.bankName },
    { icon: UserRound, key: 'beneficiary', label: t('payment.accountHolder'), value: selected.beneficiaryName },
    { icon: Hash, key: 'iban', label: t('payment.iban'), value: selected.iban },
    { icon: Wallet, key: 'amount', label: t('payment.transferAmount'), value: amountLabel },
  ];

  return (
    <View style={styles.container}>
      {accounts.length > 1 ? (
        <Glass recipe="frost" radius={sawaaRadius.tile} padding={sawaaSpacing.md} style={styles.accountPicker}>
          {accounts.map((account) => {
            const isSelected = selected.id === account.id;
            const c = cellColors({ selected: isSelected });
            return (
              <Pressable
                key={account.id}
                onPress={() => onSelectAccount(account.id)}
                accessibilityRole="radio"
                accessibilityLabel={account.label}
                accessibilityState={{ selected: isSelected }}
                style={[styles.accountCell, { flexDirection: dir.row, backgroundColor: c.backgroundColor, borderColor: c.borderColor }]}
              >
                <Text style={[styles.accountCellText, { fontFamily: f500, color: c.foreground, textAlign: dir.textAlign, writingDirection: dir.writingDirection }]}>
                  {account.label}
                </Text>
                {isSelected ? <View testID="bank-account-selected-check" accessible={false}><Check size={18} color={c.foreground} /></View> : null}
              </Pressable>
            );
          })}
        </Glass>
      ) : null}

      <InfoRows rows={details} layout="stacked" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: sawaaSpacing.flow },
  accountPicker: { gap: sawaaSpacing.flow },
  accountCell: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: sawaaSpacing.sm,
    paddingHorizontal: sawaaSpacing.md,
    paddingVertical: sawaaSpacing.sm,
    borderRadius: sawaaRadius.cell,
    borderWidth: 1,
  },
  accountCellText: { flex: 1, minWidth: 0, fontSize: sawaaType.body.fontSize, lineHeight: sawaaType.body.lineHeight },
});
