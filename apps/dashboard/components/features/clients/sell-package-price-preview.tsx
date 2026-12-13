"use client"

/**
 * Server-computed price preview for the sell-package dialog.
 *
 * Renders normalized frozen prices from the selected family option or
 * standalone package (subtotal / discountAmount / finalPrice). The discount is
 * the sum of the per-item discounts — the backend's
 * `ComputePackagePriceService` aggregates it, so the preview just renders the
 * numbers the catalog endpoint already returned (no client-side re-derivation).
 */

import { Label } from "@sawaa/ui"

import { FormattedCurrency } from "@/components/features/shared/sar-symbol"
import { useLocale } from "@/components/locale-provider"
import type { SessionPackage } from "@/lib/types/package"
import { resolveSalePreview, type SalePreview } from "./sell-package-price"

interface Props {
  pkg?: SessionPackage
  preview?: SalePreview
}

export function SellPackagePricePreview({ pkg, preview }: Props) {
  const { locale, t } = useLocale()
  const price = preview ?? (pkg ? resolveSalePreview({ kind: "standalone", option: pkg }) : undefined)
  if (!price) return null
  if (price.status === "unavailable") {
    return <p role="alert" className="text-sm text-destructive">{t("packages.sell.price.unavailable")}</p>
  }
  const { subtotal, discountAmount, vatRate, vatAmount, total } = price

  return (
    <div className="flex flex-col gap-2 rounded-lg border bg-muted/30 p-3">
      <Label className="text-xs uppercase tracking-wide text-muted-foreground">
        {t("packages.sell.frozenPrice")}
      </Label>
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">
          {t("packages.sell.price.subtotal")}
        </span>
        <span className="tabular-nums">
          <FormattedCurrency amount={subtotal} locale={locale} decimals={2} />
        </span>
      </div>
      {discountAmount > 0 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">
            {t("packages.sell.price.discount")}
          </span>
          <span className="tabular-nums text-success">
            -
            <FormattedCurrency amount={discountAmount} locale={locale} decimals={2} />
          </span>
        </div>
      )}
      {vatAmount > 0 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">
            {t("packages.sell.price.vat").replace("{rate}", String(Math.round(vatRate * 10000) / 100))}
          </span>
          <span className="tabular-nums">
            <FormattedCurrency amount={vatAmount} locale={locale} decimals={2} />
          </span>
        </div>
      )}
      <div className="flex items-center justify-between border-t pt-1.5 mt-0.5">
        <span className="text-sm font-medium">
          {t("packages.sell.price.total")}
        </span>
        <span className="tabular-nums text-base font-semibold text-foreground">
          <FormattedCurrency amount={total} locale={locale} decimals={2} />
        </span>
      </div>
    </div>
  )
}
