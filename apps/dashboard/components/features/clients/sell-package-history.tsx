"use client"

import { useEffect, useState } from "react"
import { Button } from "@sawaa/ui"
import { fetchClientPackagePurchases } from "@/lib/api/package-purchases"
import type { PackagePurchase } from "@/lib/types/package-purchase"

type ReadResult = { clientId: string; revision: number } & (
  | { status: "ready"; purchases: PackagePurchase[] }
  | { status: "error" }
)

/** A new network read per reopened unresolved dialog, independent of cached balances. */
export function useFreshPackageSaleHistory(clientId: string, enabled: boolean) {
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState<ReadResult | null>(null)
  useEffect(() => {
    if (!enabled) return
    let obsolete = false
    fetchClientPackagePurchases(clientId).then((purchases) => {
      if (!Array.isArray(purchases)) throw new Error("Invalid purchase history")
      if (!obsolete) setResult({ clientId, revision, status: "ready", purchases })
    }).catch(() => {
      if (!obsolete) setResult({ clientId, revision, status: "error" })
    })
    return () => { obsolete = true }
  }, [clientId, enabled, revision])
  const current = enabled && result?.clientId === clientId && result.revision === revision ? result : null
  const status = !enabled ? "idle" : current?.status ?? "loading"
  const retry = () => { if (status === "error") setRevision((value) => value + 1) }
  return { status, purchases: current?.status === "ready" ? current.purchases : [], retry }
}

interface Props {
  history: ReturnType<typeof useFreshPackageSaleHistory>
  packageId: string
  locale: "ar" | "en"
  t: (key: string) => string
}

export function SellPackageHistory({ history, packageId, locale, t }: Props) {
  if (history.status === "idle") return null
  if (history.status === "loading") return <p role="status">{t("packages.sell.history.loading")}</p>
  if (history.status === "error") return <div className="flex flex-col gap-2">
    <p role="status">{t("packages.sell.history.error")}</p>
    <Button type="button" variant="outline" onClick={history.retry}>{t("packages.sell.history.retry")}</Button>
  </div>
  const latest = history.purchases.filter((purchase) => purchase.packageId === packageId)
    .sort((left, right) => Date.parse(right.paidAt) - Date.parse(left.paidAt))[0]
  return <section className="rounded-lg border p-3 text-sm" aria-label={t("packages.sell.history.latest")}>
    {latest ? <>
      <p className="font-medium">{t("packages.sell.history.latest")}</p>
      <p>{locale === "ar" ? latest.packageNameAr : latest.packageNameEn ?? latest.packageNameAr}</p>
      <time dateTime={latest.paidAt}>{new Date(latest.paidAt).toLocaleString(locale === "ar" ? "ar-SA-u-ca-gregory" : "en-GB", { timeZone: "Asia/Riyadh" })}</time>
      <p>{t(`packages.balances.status.${latest.status.toLowerCase()}`)}</p>
    </> : <p>{t("packages.sell.history.empty")}</p>}
  </section>
}
