"use client"

/**
 * Sell-package dialog shell — Sawaa Dashboard
 *
 * Wraps `SellPackageForm` in a Dialog. The form lives in a sibling file
 * so this shell stays small. The client-detail page keeps this owner mounted;
 * only the form remounts on open. Unresolved attempts survive close/reopen in
 * this client-scoped state. Changing the active client clears that ownership.
 * Dismissal waits for an in-flight request to settle, preserving its outcome.
 *
 * UX gates:
 *   - `canDo("invoice", "create")` on the trigger button. Backend CASL
 *     (`@CheckPermissions({ action: 'create', subject: 'Invoice' })`) is
 *     the source of truth; the UI gate is defense-in-depth so the button
 *     doesn't show for users who can't write invoices.
 */

import { useEffect, useRef, useState } from "react"
import type { PackageSaleAttempt } from "./sell-package-attempt"
import { HugeiconsIcon } from "@hugeicons/react"
import { ShoppingBagAddIcon } from "@hugeicons/core-free-icons"

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@sawaa/ui"

import { useLocale } from "@/components/locale-provider"
import { SellPackageForm } from "./sell-package-form"

/* ─── Props ─── */

interface SellPackageDialogProps {
  clientId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

/* ─── Component ─── */

export function SellPackageDialog(props: SellPackageDialogProps) {
  return <ClientSaleDialog key={props.clientId} {...props} />
}

function ClientSaleDialog({ clientId, open, onOpenChange }: SellPackageDialogProps) {
  const [attempt, setAttempt] = useState<PackageSaleAttempt | null>(null)
  const pendingRef = useRef(false)
  const mountedRef = useRef(true)
  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])
  const { t } = useLocale()
  return (
    <Dialog open={open} onOpenChange={(next) => {
      if (!pendingRef.current) onOpenChange(next)
    }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <HugeiconsIcon
              icon={ShoppingBagAddIcon}
              size={18}
              className="text-primary"
            />
            {t("packages.sell.title")}
          </DialogTitle>
          <DialogDescription>{t("packages.sell.description")}</DialogDescription>
        </DialogHeader>
        {open && (
          <SellPackageForm
            clientId={clientId}
            initialAttempt={attempt}
            onAttemptChange={(next) => { if (mountedRef.current) setAttempt(next) }}
            onPendingChange={(pending) => { pendingRef.current = pending }}
            onClose={() => { if (mountedRef.current) onOpenChange(false) }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}