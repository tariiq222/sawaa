"use client"

import { useRef, useState } from "react"
import { Button, Label, Textarea } from "@sawaa/ui"
import { useLocale } from "@/components/locale-provider"
import { useAuth } from "@/components/providers/auth-provider"
import { FormattedCurrency } from "@/components/features/shared/sar-symbol"
import { useRefundReviewMutation } from "@/hooks/use-refund-review-mutations"
import type { Payment, PaymentRefundRequest } from "@/lib/types/payment"

/**
 * `GET /dashboard/finance/payments/:id` returns `RefundRequest.amount` straight
 * from Prisma as a `Decimal`, which serializes as a decimal STRING (e.g.
 * `"2500"`). The manual-refund DTO declares `amount?: number` with `@IsInt()`,
 * and production disables implicit conversion, so forwarding the raw string was
 * rejected with 400 before any money moved. Convert once, at the boundary.
 *
 * The column stores integer halalas (`RefundRequest.amount @db.Decimal(12,2)`),
 * so this only normalises the representation, never rescales the value.
 */
function refundAmountHalalas(amount: PaymentRefundRequest["amount"]): number | null {
  // Check before converting so fractional halalas cannot be silently rounded.
  if (typeof amount !== "number" && typeof amount !== "string") return null
  if (!/^\d+(?:\.0+)?$/.test(String(amount))) return null
  const value = Number(amount)
  return Number.isSafeInteger(value) && value > 0 ? value : null
}

export function PaymentRefundRequests({ payment }: { payment: Payment }) {
  const { t } = useLocale()
  const { canDo } = useAuth()
  const canReview = payment.method === "ONLINE_CARD" ? canDo("refund", "manage") : canDo("payment", "update")
  return <section className="flex flex-col gap-3 sm:col-span-2" aria-label={t("refund.review.title")}>
    <h3 className="text-sm font-semibold">{t("refund.review.title")}</h3>
    <p className="text-sm text-muted-foreground">{t("refund.review.description")}</p>
    {payment.refundRequests?.map((request) => <RefundRequestRow key={request.id} payment={payment} request={request} canReview={canReview} />)}
  </section>
}

function RefundRequestRow({ payment, request, canReview }: { payment: Payment; request: PaymentRefundRequest; canReview: boolean }) {
  const { t, locale } = useLocale()
  const mutation = useRefundReviewMutation(payment)
  const [reason, setReason] = useState("")
  const [returned, setReturned] = useState(false)
  const [error, setError] = useState(false)
  const [result, setResult] = useState<string>()
  const submitting = useRef(false)
  const status = request.status === "PENDING_REVIEW" ? result ?? request.status : request.status
  const pending = status === "PENDING_REVIEW" && canReview
  const manual = payment.method !== "ONLINE_CARD"
  const amount = refundAmountHalalas(request.amount)
  const reasonId = `refund-review-reason-${request.id}`
  const knownStatus = ["PENDING_REVIEW", "PROCESSING", "COMPLETED", "FAILED", "DENIED", "MANUAL_REVIEW"].includes(status)

  async function submit(action: "settle" | "approve" | "deny") {
    if (submitting.current || !pending || (action !== "approve" && !reason.trim()) || (action === "settle" && !returned)) return
    const refundRequestId = request.id
    const input: Parameters<typeof mutation.mutateAsync>[0] | null = action === "deny"
      ? { action, refundRequestId, reason: reason.trim() }
      : amount === null ? null
        : action === "settle"
          ? { action, refundRequestId, reason: reason.trim(), amount }
          : { action, refundRequestId }
    if (!input) return
    submitting.current = true
    setError(false)
    try {
      const response = await mutation.mutateAsync(input)
      setResult(response.status)
    } catch {
      setError(true)
    } finally { submitting.current = false }
  }

  return <div className="flex flex-col gap-3 rounded-lg border p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      {amount === null
        ? <p role="alert" className="text-sm text-error">{t("refund.review.invalidAmount")}</p>
        : <FormattedCurrency amount={amount} locale={locale} decimals={2} />}
      <p role="status" className="text-sm">{t(`refund.review.status.${knownStatus ? status : "UNKNOWN"}`)}</p>
    </div>
    {request.reason && <p className="text-sm text-muted-foreground">{request.reason}</p>}
    {pending && <>
      <Label htmlFor={reasonId}>{t("refund.reasonLabel")}</Label>
      <Textarea id={reasonId} value={reason} onChange={(event) => setReason(event.target.value)} disabled={mutation.isPending} />
      {manual && <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={returned} onChange={(event) => setReturned(event.target.checked)} disabled={mutation.isPending} className="mt-1" />
        {t("refund.review.returnedConfirmation")}
      </label>}
      {error && <p role="alert" className="text-sm text-error">{t("refund.errorToast")}</p>}
      <div className="flex flex-wrap gap-2" aria-busy={mutation.isPending}>
        {manual ? <Button type="button" disabled={amount === null || mutation.isPending || !reason.trim() || !returned} onClick={() => void submit("settle")}>
          {t("refund.review.recordReturn")}
        </Button> : <>
          <Button type="button" disabled={amount === null || mutation.isPending} onClick={() => void submit("approve")}>{t("refund.review.approve")}</Button>
          <Button type="button" variant="outline" disabled={mutation.isPending || !reason.trim()} onClick={() => void submit("deny")}>{t("refund.review.deny")}</Button>
        </>}
      </div>
    </>}
  </div>
}
