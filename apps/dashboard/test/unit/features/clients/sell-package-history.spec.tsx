import { useState } from "react"
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"
import { arPackages } from "@/lib/translations/ar.packages"
import { enPackages } from "@/lib/translations/en.packages"
import { state, choose, submitButton } from "./sell-package-fixture"
import { SellPackageDialog } from "@/components/features/clients/sell-package-dialog"

function Host({ clientId = "client" }: { clientId?: string }) {
  const [open, setOpen] = useState(true)
  return <><button onClick={() => setOpen(true)}>Open sale</button><SellPackageDialog clientId={clientId} open={open} onOpenChange={setOpen} /></>
}
const previousSale = {
  id: "previous-sale", packageId: "single", packageNameAr: "باقة سابقة", packageNameEn: "Previous package",
  paidAt: "2026-12-13T10:00:00.000Z", createdAt: "2026-12-13T10:00:00.000Z", status: "ACTIVE",
  subtotalSnapshot: 22000, discountSnapshot: 0, amountPaid: 22000, vatAmount: 0, totalCharged: 22000,
  refundAmount: 0, refundedAt: null, notes: null, credits: [], invoiceId: "invoice", branchId: "branch",
  packageFamilyId: null, offerSnapshot: null, familyId: null, familyNameAr: null, familyNameEn: null,
  optionNameAr: null, optionNameEn: null, sessionCount: null, modelVersion: "LEGACY",
}
async function reopenUnresolved(locale: "ar" | "en" = "en") {
  const copy = locale === "ar" ? arPackages : enPackages
  await choose(copy["packages.sell.package"], locale === "ar" ? "باقة" : "Standalone")
  await choose(copy["packages.sell.branch"], locale === "ar" ? "الفرع" : "Branch")
  await userEvent.click(screen.getByRole("button", { name: copy["packages.sell.submit"] }))
  await waitFor(() => expect(state.mutateAsync).toHaveBeenCalledOnce())
  await userEvent.click(screen.getByRole("button", { name: copy["packages.sell.cancel"] }))
  await userEvent.click(screen.getByRole("button", { name: "Open sale" }))
}
function acknowledge() { return screen.getByRole("button", { name: /checked.*previous.*sales/i }) }

describe("fresh previous-sales evidence", () => {
  it.each(["en", "ar"] as const)("requires a successful fresh read and renders matching sale evidence before acknowledgement (%s)", async (locale) => {
    state.locale = locale
    state.mutateAsync.mockRejectedValueOnce(new TypeError("Lost response"))
    let resolve!: (value: unknown) => void
    state.fetchPurchases.mockImplementationOnce(() => new Promise((done) => { resolve = done }))
    render(<Host />)
    await reopenUnresolved(locale)
    const copy = locale === "ar" ? arPackages : enPackages
    const button = () => screen.getByRole("button", { name: copy["packages.sell.attempt.checked"] })
    expect(state.fetchPurchases).toHaveBeenCalledWith("client")
    expect(button()).toBeDisabled()
    fireEvent.click(button())
    expect(screen.getByRole("alert")).toBeInTheDocument()
    await act(async () => resolve([{ ...previousSale, packageId: "unrelated", paidAt: "2026-12-13T11:00:00.000Z" }, previousSale]))
    expect(screen.getByText(locale === "ar" ? "باقة سابقة" : "Previous package")).toBeInTheDocument()
    expect(document.querySelector("time")).toHaveAttribute("datetime", "2026-12-13T10:00:00.000Z")
    expect(button()).toBeEnabled()
  })

  it("blocks offline/failed reset and permits it only after retry displays fresh empty evidence", async () => {
    state.mutateAsync.mockRejectedValueOnce(new TypeError("Lost response"))
    state.fetchPurchases.mockRejectedValueOnce(new TypeError("Offline")).mockResolvedValueOnce([])
    render(<Host />)
    await reopenUnresolved()
    await waitFor(() => expect(screen.getByText(/could not.*previous.*sales/i)).toBeInTheDocument())
    expect(acknowledge()).toBeDisabled()
    fireEvent.click(acknowledge())
    expect(state.mutateAsync).toHaveBeenCalledOnce()
    await userEvent.click(screen.getByRole("button", { name: /retry.*sales/i }))
    await waitFor(() => expect(screen.getByText(/no.*previous.*sales.*package/i)).toBeInTheDocument())
    expect(state.fetchPurchases).toHaveBeenCalledTimes(2)
    await choose("Package", "Standalone")
    await choose("Branch", "Branch")
    fireEvent.change(screen.getByLabelText("Notes"), { target: { value: "New attempt" } })
    expect(submitButton()).toBeDisabled()
    await userEvent.click(acknowledge())
    expect(submitButton()).toBeEnabled()
  })

  it("allows original same-key retry while the fresh history read is offline", async () => {
    state.mutateAsync.mockRejectedValueOnce(new TypeError("Lost response"))
    state.fetchPurchases.mockRejectedValueOnce(new TypeError("Offline"))
    render(<Host />)
    await reopenUnresolved()
    const key = state.mutateAsync.mock.calls[0][0].idempotencyKey
    await choose("Package", "Standalone")
    await choose("Branch", "Branch")
    expect(acknowledge()).toBeDisabled()
    expect(submitButton()).toBeEnabled()
    await userEvent.click(submitButton())
    await waitFor(() => expect(state.mutateAsync).toHaveBeenCalledTimes(2))
    expect(state.mutateAsync.mock.calls[1][0].idempotencyKey).toBe(key)
  })

  it("ignores obsolete results after switching the active client", async () => {
    state.mutateAsync.mockRejectedValueOnce(new TypeError("Lost response"))
    let resolve!: (value: unknown) => void
    state.fetchPurchases.mockImplementationOnce(() => new Promise((done) => { resolve = done }))
    const { rerender } = render(<Host />)
    await reopenUnresolved()
    rerender(<Host clientId="other-client" />)
    await act(async () => resolve([previousSale]))
    expect(screen.queryByText("Previous package")).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /checked.*previous.*sales/i })).not.toBeInTheDocument()
    await choose("Package", "Standalone")
    await choose("Branch", "Branch")
    expect(submitButton()).toBeEnabled()
  })
})
