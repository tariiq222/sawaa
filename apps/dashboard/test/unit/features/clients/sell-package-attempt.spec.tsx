import { StrictMode, useState } from "react"
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { arPackages } from "@/lib/translations/ar.packages"
import { state, choose, submitButton } from "./sell-package-fixture"
import { SellPackageDialog } from "@/components/features/clients/sell-package-dialog"
import { ApiError } from "@/lib/api"
import { SellPackageForm } from "@/components/features/clients/sell-package-form"

async function selectSale() {
  await choose("Package", "Standalone")
  await choose("Branch", "Branch")
}
function changeNotes(value: string) {
  fireEvent.change(screen.getByLabelText("Notes"), { target: { value } })
}
function DialogHost({ clientId = "client" }: { clientId?: string }) {
  const [open, setOpen] = useState(true)
  return <><button onClick={() => setOpen(true)}>Open sale</button><SellPackageDialog clientId={clientId} open={open} onOpenChange={setOpen} /></>
}

describe("package sale unresolved attempts", () => {
  it.each([
    new TypeError("Failed to fetch"), new Error("Timeout"), { network: "lost" },
    new ApiError(0, "Network error", {}), new ApiError(408, "Request timeout", {}),
    new ApiError(503, "Service unavailable", {}),
  ])("blocks edited input after ambiguous %s and preserves the key through generic retry errors", async (error) => {
    state.mutateAsync.mockRejectedValueOnce(error).mockRejectedValueOnce(new ApiError(400, "Invalid request", {}))
    render(<SellPackageForm clientId="client" onClose={vi.fn()} />)
    await selectSale()
    await userEvent.click(submitButton())
    await waitFor(() => expect(state.mutateAsync).toHaveBeenCalledOnce())
    const key = state.mutateAsync.mock.calls[0][0].idempotencyKey
    changeNotes("Different sale")
    expect(submitButton()).toBeDisabled()
    expect(screen.getByRole("alert")).toHaveTextContent(/previous.*sale.*restore|restore.*original/i)
    fireEvent.click(submitButton())
    expect(state.mutateAsync).toHaveBeenCalledOnce()
    changeNotes("")
    expect(submitButton()).toBeEnabled()
    await userEvent.click(submitButton())
    await waitFor(() => expect(state.mutateAsync).toHaveBeenCalledTimes(2))
    expect(state.mutateAsync.mock.calls[1][0].idempotencyKey).toBe(key)
    await choose("Package", "Family · Option")
    expect(submitButton()).toBeDisabled()
    fireEvent.click(submitButton())
    expect(state.mutateAsync).toHaveBeenCalledTimes(2)
  })

  it.each(["branch", "method"])("blocks changing %s after a lost response and allows restoring it", async (field) => {
    state.extraChoices = true
    state.mutateAsync.mockRejectedValueOnce(new TypeError("Lost response"))
    render(<SellPackageForm clientId="client" onClose={vi.fn()} />)
    await selectSale()
    await userEvent.click(submitButton())
    await waitFor(() => expect(state.mutateAsync).toHaveBeenCalledOnce())
    const key = state.mutateAsync.mock.calls[0][0].idempotencyKey
    if (field === "branch") await choose("Branch", "Other branch")
    else await userEvent.click(screen.getByRole("radio", { name: "Bank transfer" }))
    expect(submitButton()).toBeDisabled()
    expect(screen.getByRole("alert")).toHaveTextContent(/restore.*original/i)
    if (field === "branch") await choose("Branch", "Branch")
    else await userEvent.click(screen.getByRole("radio", { name: "Cash" }))
    expect(submitButton()).toBeEnabled()
    await userEvent.click(submitButton())
    await waitFor(() => expect(state.mutateAsync).toHaveBeenCalledTimes(2))
    expect(state.mutateAsync.mock.calls[1][0].idempotencyKey).toBe(key)
  })

  it("explains restoring the original attempt in Arabic", async () => {
    state.locale = "ar"
    state.mutateAsync.mockRejectedValueOnce(new TypeError("Network failed"))
    render(<SellPackageForm clientId="client" onClose={vi.fn()} />)
    await choose(arPackages["packages.sell.package"], "باقة")
    await choose(arPackages["packages.sell.branch"], "الفرع")
    await userEvent.click(screen.getByRole("button", { name: arPackages["packages.sell.submit"] }))
    await waitFor(() => expect(state.mutateAsync).toHaveBeenCalledOnce())
    fireEvent.change(screen.getByLabelText(arPackages["packages.sell.notes"]), { target: { value: "تغيير" } })
    expect(screen.getByRole("alert")).toHaveTextContent(/راجع.*المبيعات.*السابقة.*أعد.*الأصلية/)
    expect(screen.getByRole("button", { name: arPackages["packages.sell.submit"] })).toBeDisabled()
  })

  it("allows a corrected ordinary 4xx rejection to start a new attempt", async () => {
    state.mutateAsync.mockRejectedValueOnce(new ApiError(400, "Correct the request", {}))
    render(<SellPackageForm clientId="client" onClose={vi.fn()} />)
    await selectSale()
    await userEvent.click(submitButton())
    await waitFor(() => expect(state.mutateAsync).toHaveBeenCalledOnce())
    const key = state.mutateAsync.mock.calls[0][0].idempotencyKey
    changeNotes("Corrected")
    expect(submitButton()).toBeEnabled()
    await userEvent.click(submitButton())
    await waitFor(() => expect(state.mutateAsync).toHaveBeenCalledTimes(2))
    expect(state.mutateAsync.mock.calls[1][0].idempotencyKey).not.toBe(key)
  })

  it("preserves an unresolved sale through real close/reopen and requires acknowledgement before a new attempt", async () => {
    state.mutateAsync.mockRejectedValueOnce(new TypeError("Lost response"))
    render(<StrictMode><DialogHost /></StrictMode>)
    await selectSale()
    await userEvent.click(submitButton())
    await waitFor(() => expect(state.mutateAsync).toHaveBeenCalledOnce())
    const key = state.mutateAsync.mock.calls[0][0].idempotencyKey
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }))
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Open sale" }))
    expect(screen.getByRole("alert")).toHaveTextContent(/previous.*sale|past.*sales/i)
    await selectSale()
    changeNotes("A new sale")
    expect(submitButton()).toBeDisabled()
    expect(state.mutateAsync).toHaveBeenCalledOnce()
    await userEvent.click(screen.getByRole("button", { name: /checked.*previous.*sales/i }))
    expect(submitButton()).toBeEnabled()
    await userEvent.click(submitButton())
    await waitFor(() => expect(state.mutateAsync).toHaveBeenCalledTimes(2))
    expect(state.mutateAsync.mock.calls[1][0].idempotencyKey).not.toBe(key)
  })

  it("retries original values after reopen with the same unresolved key", async () => {
    state.mutateAsync.mockRejectedValueOnce(new TypeError("Lost response"))
    render(<DialogHost />)
    await selectSale()
    await userEvent.click(submitButton())
    await waitFor(() => expect(state.mutateAsync).toHaveBeenCalledOnce())
    const key = state.mutateAsync.mock.calls[0][0].idempotencyKey
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }))
    await userEvent.click(screen.getByRole("button", { name: "Open sale" }))
    await selectSale()
    expect(submitButton()).toBeEnabled()
    await userEvent.click(submitButton())
    await waitFor(() => expect(state.mutateAsync).toHaveBeenCalledTimes(2))
    expect(state.mutateAsync.mock.calls[1][0].idempotencyKey).toBe(key)
  })

  it("keeps a committed-key conflict sticky through reopen until previous sales are acknowledged", async () => {
    state.mutateAsync.mockRejectedValueOnce(new ApiError(409, "Used key", {}, "PACKAGE_PURCHASE_KEY_REUSED"))
    render(<DialogHost />)
    await selectSale()
    await userEvent.click(submitButton())
    await waitFor(() => expect(submitButton()).toBeDisabled())
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }))
    await userEvent.click(screen.getByRole("button", { name: "Open sale" }))
    await selectSale()
    expect(submitButton()).toBeDisabled()
    expect(screen.getByRole("alert")).toHaveTextContent(/check.*past.*sales/i)
    await userEvent.click(screen.getByRole("button", { name: /checked.*previous.*sales/i }))
    expect(submitButton()).toBeEnabled()
    await userEvent.click(submitButton())
    await waitFor(() => expect(state.mutateAsync).toHaveBeenCalledTimes(2))
  })

  it("prevents dismissal while pending and retains the later ambiguous outcome", async () => {
    let reject!: (error: unknown) => void
    state.mutateAsync.mockImplementationOnce(() => new Promise((_, fail) => { reject = fail }))
    render(<DialogHost />)
    await selectSale()
    await userEvent.click(submitButton())
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled()
    await userEvent.keyboard("{Escape}")
    expect(screen.getByRole("dialog")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Close" }))
    expect(screen.getByRole("dialog")).toBeInTheDocument()
    await act(async () => reject(new TypeError("Lost response")))
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }))
    await userEvent.click(screen.getByRole("button", { name: "Open sale" }))
    expect(screen.getByRole("alert")).toHaveTextContent(/previous.*sale|past.*sales/i)
    expect(state.mutateAsync).toHaveBeenCalledOnce()
  })

  it("does not close the new client’s dialog when the old client’s in-flight sale settles", async () => {
    let resolve!: (value: unknown) => void
    state.mutateAsync.mockImplementationOnce(() => new Promise((done) => { resolve = done }))
    const { rerender } = render(<DialogHost />)
    await selectSale()
    await userEvent.click(submitButton())
    rerender(<DialogHost clientId="other-client" />)
    await act(async () => resolve({}))
    expect(screen.getByRole("dialog")).toBeInTheDocument()
    await selectSale()
    expect(submitButton()).toBeEnabled()
  })

  it("clears attempt ownership when the active client changes", async () => {
    state.mutateAsync.mockRejectedValueOnce(new TypeError("Lost response"))
    const { rerender } = render(<DialogHost />)
    await selectSale()
    await userEvent.click(submitButton())
    await waitFor(() => expect(state.mutateAsync).toHaveBeenCalledOnce())
    const key = state.mutateAsync.mock.calls[0][0].idempotencyKey
    rerender(<DialogHost clientId="other-client" />)
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    await selectSale()
    changeNotes("Other client")
    expect(submitButton()).toBeEnabled()
    await userEvent.click(submitButton())
    await waitFor(() => expect(state.mutateAsync).toHaveBeenCalledTimes(2))
    expect(state.mutateAsync.mock.calls[1][0]).toMatchObject({ clientId: "other-client" })
    expect(state.mutateAsync.mock.calls[1][0].idempotencyKey).not.toBe(key)
  })
})
