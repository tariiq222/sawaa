"use client"

/** Sell-package form body: package, branch, manual payment, notes and price.
 * The sale hook refreshes balances/invoices on success; failures retain the
 * attempt key, and stale pricing requires refresh and explicit confirmation.
 */
import { useMemo, useState } from "react"

import {
  Button,
  DialogBody,
  DialogFooter,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Textarea,
} from "@sawaa/ui"

import { useLocale } from "@/components/locale-provider"
import { usePackagesList } from "@/hooks/use-packages"
import { usePackageFamilies } from "@/hooks/use-package-families"
import { useBranches } from "@/hooks/use-branches"
import { usePaymentSettings } from "@/hooks/use-organization-settings"
import { cn } from "@/lib/utils"
import type { SessionPackage } from "@/lib/types/package"
import { SellPackageHistory } from "./sell-package-history"
import { SellPackagePricePreview } from "./sell-package-price-preview"
import { resolveSalePreview } from "./sell-package-price"
import { METHOD_OPTIONS, type PayMethod } from "./sell-package-payment-methods"
import { usePackageSaleAttempt, type PackageSaleAttempt } from "./sell-package-attempt"

interface SellPackageFormProps {
  clientId: string
  onClose: () => void
  initialAttempt?: PackageSaleAttempt | null
  onAttemptChange?: (attempt: PackageSaleAttempt | null) => void
  onPendingChange?: (pending: boolean) => void
}

export function SellPackageForm({ clientId, onClose, initialAttempt, onAttemptChange, onPendingChange }: SellPackageFormProps) {
  const { t, locale } = useLocale()
  const { packages, isLoading: packagesLoading, refetch: refetchPackages } = usePackagesList()
  const { data: families = [], isLoading: familiesLoading, refetch: refetchFamilies } = usePackageFamilies()
  const { branches, isLoading: branchesLoading } = useBranches()
  const { data: paymentSettings } = usePaymentSettings()

  // The list excludes archived rows; only active packages can be sold.
  const sellable = useMemo(
    () => (packages ?? []).filter((p) => p.isActive),
    [packages],
  )
  const familyChoices = useMemo(
    () => families.flatMap((family) => family.options.filter((option) => option.isActive && !option.archivedAt).map((option) => ({ kind: "family" as const, option, vatRate: family.vatRate, familyId: family.id, familyNameAr: family.nameAr, familyNameEn: family.nameEn }))),
    [families],
  )

  const activeBranches = useMemo(
    () => (branches ?? []).filter((b) => b.isActive),
    [branches],
  )

  // Same enabled-methods gating as record-payment-dialog so the user
  // never sees options the clinic has disabled.
  const enabledMethods = useMemo(() => {
    const list = METHOD_OPTIONS.filter((m) => paymentSettings?.[m.settingKey])
    return list.length > 0 ? list : METHOD_OPTIONS.filter((m) => m.value === "CASH")
  }, [paymentSettings])

  const [packageSelection, setPackageSelection] = useState<string>("")
  const [priceChanged, setPriceChanged] = useState(false)
  const [refreshingPrices, setRefreshingPrices] = useState(false)
  const [branchId, setBranchId] = useState<string>("")
  const [method, setMethod] = useState<PayMethod>(
    (enabledMethods[0]?.value as PayMethod) ?? "CASH",
  )
  const [notes, setNotes] = useState("")

  const selectedChoice = useMemo(() => {
    if (packageSelection.startsWith("family:")) {
      const [familyId, packageId] = packageSelection.slice("family:".length).split(":")
      return familyChoices.find((choice) => choice.familyId === familyId && choice.option.id === packageId)
    }
    const option = sellable.find((pkg) => pkg.id === packageSelection)
    return option ? { kind: "standalone" as const, option, familyId: undefined, familyNameAr: undefined, familyNameEn: undefined } : undefined
  }, [familyChoices, packageSelection, sellable])
  const salePreview = resolveSalePreview(selectedChoice)
  const packageId = selectedChoice?.option.id ?? ""

  // The activeMethod handles the late-loads-settings race: if the user
  // already picked a method that gets disabled, fall back to the first
  // enabled one. Same approach as record-payment-dialog.
  const activeMethod: PayMethod = enabledMethods.some((m) => m.value === method)
    ? method
    : (enabledMethods[0]?.value as PayMethod) ?? "CASH"

  const attempt = usePackageSaleAttempt({
    input: { packageId, packageFamilyId: selectedChoice?.familyId, clientId, branchId, method: activeMethod,
      notes: notes.trim() || undefined, expectedTotalHalalas: salePreview.status === "available" ? salePreview.total : undefined },
    enabled: salePreview.status === "available" && !!packageId && !!branchId && !!activeMethod &&
      !refreshingPrices && !packagesLoading && !familiesLoading && !branchesLoading,
    initialAttempt, onAttemptChange, onPendingChange, onClose, t,
    onPriceChanged: async () => {
      setPackageSelection("")
      setPriceChanged(true)
      setRefreshingPrices(true)
      await Promise.allSettled([refetchPackages(), refetchFamilies()])
      setRefreshingPrices(false)
    },
  })

  const packageLabel = (p: SessionPackage) =>
    locale === "ar" ? p.nameAr : (p.nameEn ?? p.nameAr)

  return (
    <>
      <DialogBody>
        <div className="flex flex-col gap-4">
          {(attempt.notice || priceChanged) && <p role="alert" className="text-sm text-destructive">{t(attempt.notice ?? "packages.sell.price.changed")}</p>}
          <SellPackageHistory history={attempt.history} packageId={attempt.originalPackageId} locale={locale} t={t} />
          {attempt.canAcknowledge && <Button type="button" variant="outline" disabled={attempt.isPending || !attempt.canReset} onClick={attempt.acknowledgePreviousSales}>{t("packages.sell.attempt.checked")}</Button>}
          <div className="flex flex-col gap-2">
            <Label htmlFor="sell-package">{t("packages.sell.package")}</Label>
            {packagesLoading || familiesLoading ? (
              <Skeleton className="h-10 w-full" />
            ) : sellable.length === 0 && familyChoices.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("packages.sell.noPackages")}
              </p>
            ) : (
              <Select value={packageSelection} disabled={refreshingPrices} onValueChange={(value) => {
                setPackageSelection(value)
                setPriceChanged(false)
              }}>
                <SelectTrigger id="sell-package" className="w-full">
                  <SelectValue placeholder={t("packages.sell.packagePlaceholder")} />
                </SelectTrigger>
                <SelectContent>
                  {sellable.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {packageLabel(p)}
                    </SelectItem>
                  ))}
                  {familyChoices.map(({ option, familyId, familyNameAr, familyNameEn }) => (
                    <SelectItem key={`family:${familyId}:${option.id}`} value={`family:${familyId}:${option.id}`}>
                      {locale === "ar" ? (familyNameAr ?? familyNameEn ?? option.nameAr) : (familyNameEn ?? familyNameAr ?? option.nameAr)} · {locale === "ar" ? option.nameAr : (option.nameEn ?? option.nameAr)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="sell-branch">{t("packages.sell.branch")}</Label>
            {branchesLoading ? (
              <Skeleton className="h-10 w-full" />
            ) : activeBranches.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("packages.sell.noBranches")}
              </p>
            ) : (
              <Select value={branchId} onValueChange={setBranchId}>
                <SelectTrigger id="sell-branch" className="w-full">
                  <SelectValue placeholder={t("packages.sell.branchPlaceholder")} />
                </SelectTrigger>
                <SelectContent>
                  {activeBranches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {locale === "ar" ? b.nameAr : b.nameEn}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <Label>{t("packages.sell.paymentMethod")}</Label>
            <div
              className="grid grid-cols-3 gap-2"
              role="radiogroup"
              aria-label={t("packages.sell.paymentMethod")}
            >
              {enabledMethods.map((m) => {
                const selected = activeMethod === m.value
                return (
                  <button
                    key={m.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setMethod(m.value)}
                    className={cn(
                      "rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors",
                      selected
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-surface text-foreground hover:bg-muted",
                    )}
                  >
                    {t(m.labelKey)}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="sell-notes">{t("packages.sell.notes")}</Label>
            <Textarea
              id="sell-notes"
              rows={2}
              maxLength={2000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t("packages.sell.notesPlaceholder")}
            />
          </div>

          <SellPackagePricePreview preview={selectedChoice ? salePreview : undefined} />
        </div>
      </DialogBody>

      <DialogFooter>
        <Button type="button" variant="outline" size="sm" disabled={attempt.isPending} onClick={onClose}>
          {t("packages.sell.cancel")}
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={!attempt.canSubmit}
          onClick={attempt.submit}
        >
          {attempt.isPending
            ? t("packages.sell.submitting")
            : t("packages.sell.submit")}
        </Button>
      </DialogFooter>
    </>
  )
}
