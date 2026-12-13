/**
 * Reception-allowed manual payment methods. Mirrors the dashboard's
 * record-payment-dialog, gated by the clinic's payment settings.
 * ONLINE_CARD is rejected server-side and COUPON is reserved.
 */
export type PayMethod = "CASH" | "BANK_TRANSFER" | "MADA" | "TABBY"

export const METHOD_OPTIONS: {
  value: PayMethod
  labelKey: string
  settingKey:
    | "payMethodCashEnabled"
    | "payMethodBankEnabled"
    | "payMethodMadaEnabled"
    | "payMethodTabbyEnabled"
}[] = [
  { value: "CASH", labelKey: "packages.sell.method.cash", settingKey: "payMethodCashEnabled" },
  { value: "BANK_TRANSFER", labelKey: "packages.sell.method.bankTransfer", settingKey: "payMethodBankEnabled" },
  { value: "MADA", labelKey: "packages.sell.method.mada", settingKey: "payMethodMadaEnabled" },
  { value: "TABBY", labelKey: "packages.sell.method.tabby", settingKey: "payMethodTabbyEnabled" },
]
