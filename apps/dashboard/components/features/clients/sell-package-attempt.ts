"use client"

import { useRef, useState } from "react"
import { toast } from "sonner"
import { useFreshPackageSaleHistory } from "./sell-package-history"
import { useSellPackage } from "@/hooks/use-package-purchases"
import { ApiError } from "@/lib/api"
import { showApiError } from "@/lib/mutation-helpers"
import type { CreatePackagePurchasePayload } from "@/lib/types/package-purchase"

export interface PackageSaleAttempt {
  fingerprint: string
  packageId: string
  idempotencyKey: string
  ambiguous: boolean
  keyReused: boolean
}

type SaleInput = Omit<CreatePackagePurchasePayload, "idempotencyKey">
interface Options {
  input: SaleInput
  enabled: boolean
  initialAttempt?: PackageSaleAttempt | null
  onAttemptChange?: (attempt: PackageSaleAttempt | null) => void
  onPendingChange?: (pending: boolean) => void
  onPriceChanged: () => Promise<void>
  onClose: () => void
  t: (key: string) => string
}

/** Retain unresolved identities in the dialog owner, never browser storage. */
export function usePackageSaleAttempt(options: Options) {
  const [saleAttempt, setSaleAttempt] = useState(options.initialAttempt ?? null)
  const sellMut = useSellPackage()
  const pendingRef = useRef(false)
  const [isPending, setIsPending] = useState(false)
  const ambiguous = saleAttempt?.ambiguous ?? false
  const keyReused = saleAttempt?.keyReused ?? false
  const [restored, setRestored] = useState(Boolean(options.initialAttempt?.ambiguous || options.initialAttempt?.keyReused))
  const { packageId, packageFamilyId, clientId, branchId, method, notes } = options.input
  // Repricing must reuse the original key: a prior lost response may have committed.
  const fingerprint = JSON.stringify({ packageId, packageFamilyId: packageFamilyId ?? null, clientId, branchId, method, notes: notes ?? null })
  const history = useFreshPackageSaleHistory(clientId, restored)
  const changed = ambiguous && saleAttempt?.fingerprint !== fingerprint
  const blocked = keyReused || changed
  const notice = keyReused ? "packages.sell.attempt.used" : changed || restored ? "packages.sell.attempt.ambiguous" : undefined
  const canSubmit = options.enabled && !isPending && !sellMut.isPending && !blocked

  function rememberAttempt(attempt: PackageSaleAttempt | null) {
    setSaleAttempt(attempt)
    options.onAttemptChange?.(attempt)
  }

  function acknowledgePreviousSales() {
    if (!restored || pendingRef.current || history.status !== "ready") return
    rememberAttempt(null)
    setRestored(false)
  }

  async function submit() {
    if (!canSubmit || pendingRef.current) return
    const attempt = saleAttempt?.fingerprint === fingerprint ? saleAttempt : {
      fingerprint, packageId, idempotencyKey: crypto.randomUUID(), ambiguous: false, keyReused: false,
    }
    rememberAttempt(attempt)
    pendingRef.current = true
    setIsPending(true)
    options.onPendingChange?.(true)
    try {
      await sellMut.mutateAsync({ ...options.input, idempotencyKey: attempt.idempotencyKey })
      rememberAttempt(null)
      toast.success(options.t("packages.sell.success"))
      options.onClose()
    } catch (error) {
      if (error instanceof ApiError && error.status === 409 && error.code === "PACKAGE_PURCHASE_KEY_REUSED") {
        rememberAttempt({ ...attempt, keyReused: true })
        return
      }
      if (error instanceof ApiError && error.status === 409 && error.code === "PACKAGE_PRICE_CHANGED") {
        await options.onPriceChanged()
        return
      }
      // Once uncertain, a later generic rejection cannot prove the first sale failed.
      if (!(error instanceof ApiError) || error.status <= 0 || error.status === 408 || error.status >= 500) {
        rememberAttempt({ ...attempt, ambiguous: true })
      }
      showApiError(error, { fallback: options.t("packages.sell.error"), t: options.t, dedupeKey: "sell-package-error" })
    } finally {
      pendingRef.current = false
      setIsPending(false)
      options.onPendingChange?.(false)
    }
  }

  return { canSubmit, isPending, notice, canAcknowledge: restored, canReset: history.status === "ready", history, originalPackageId: saleAttempt?.packageId ?? packageId, acknowledgePreviousSales, submit }
}
