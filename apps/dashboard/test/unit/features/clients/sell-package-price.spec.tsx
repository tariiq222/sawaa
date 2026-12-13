import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { arPackages } from "@/lib/translations/ar.packages"
import { enPackages } from "@/lib/translations/en.packages"
import { state, choose, submitButton, expectPrice, standalone, price } from "./sell-package-fixture"
import { ApiError } from "@/lib/api"
import { SellPackageForm } from "@/components/features/clients/sell-package-form"
import { resolveSalePreview } from "@/components/features/clients/sell-package-price"

describe("package sale catalog price", () => {
  it("shows the nested family price and preserves family identity when selling", async () => {
    render(<SellPackageForm clientId="client" onClose={vi.fn()} />)
    await choose("Package", "Family · Option")
    expect(screen.queryAllByText("0.00")).toHaveLength(0)
    expectPrice()
    await choose("Branch", "Branch")
    await userEvent.click(submitButton())
    await waitFor(() => expect(state.mutateAsync).toHaveBeenCalledOnce())
    expect(state.mutateAsync.mock.calls[0][0]).toEqual({
      idempotencyKey: expect.any(String), packageId: "option", packageFamilyId: "family",
      clientId: "client", branchId: "branch", method: "CASH", notes: undefined, expectedTotalHalalas: 22000,
    })
  })

  it("switches from a family to flat standalone prices before submitting", async () => {
    Object.assign(state.packages[0], { subtotal: 20000, discountAmount: 1000, finalPrice: 19000 })
    render(<SellPackageForm clientId="client" onClose={vi.fn()} />)
    await choose("Package", "Family · Option")
    expectPrice()
    await choose("Package", "Standalone")
    expect(screen.queryByText("220.00")).not.toBeInTheDocument()
    expect(screen.getByText("190.00")).toBeInTheDocument()
    await choose("Branch", "Branch")
    await userEvent.click(submitButton())
    await waitFor(() => expect(state.mutateAsync).toHaveBeenCalledOnce())
    expect(state.mutateAsync.mock.calls[0][0]).toMatchObject({ packageId: "single", packageFamilyId: undefined })
  })

  it("uses the family VAT setting with invoice half-up rounding", async () => {
    state.families[0].vatRate = 0.0003
    state.families[0].options[0].price = { subtotal: 5000, discountAmount: 0, finalPrice: 5000, itemUnitPrices: [] }
    render(<SellPackageForm clientId="client" onClose={vi.fn()} />)
    await choose("Package", "Family · Option")
    expect(screen.getByText("0.02")).toBeInTheDocument()
    expect(screen.getByText("50.02")).toBeInTheDocument()
    await choose("Branch", "Branch")
    await userEvent.click(submitButton())
    await waitFor(() => expect(state.mutateAsync).toHaveBeenCalledOnce())
    expect(state.mutateAsync.mock.calls[0][0].expectedTotalHalalas).toBe(5002)
  })

  it.each([undefined, null, "", "   ", "invalid", Infinity, NaN])("blocks a family with finalPrice %s instead of substituting zero", async (invalid) => {
    Object.assign(state.families[0].options[0].price, { finalPrice: invalid })
    render(<SellPackageForm clientId="client" onClose={vi.fn()} />)
    await choose("Package", "Family · Option")
    await choose("Branch", "Branch")
    expect(screen.getByRole("alert")).toHaveTextContent(/price.*unavailable/i)
    expect(screen.queryByText("0.00")).not.toBeInTheDocument()
    expect(submitButton()).toBeDisabled()
    fireEvent.click(submitButton())
    expect(state.mutateAsync).not.toHaveBeenCalled()
  })

  it("keeps an explicit free price sellable, then clears it on an invalid selection", async () => {
    Object.assign(state.packages[0], { subtotal: 0, discountAmount: 0, finalPrice: 0 })
    Object.assign(state.families[0].options[0].price, { subtotal: "" })
    render(<SellPackageForm clientId="client" onClose={vi.fn()} />)
    await choose("Branch", "Branch")
    await choose("Package", "Standalone")
    expect(submitButton()).toBeEnabled()
    expect(screen.getAllByText("0.00")).toHaveLength(2)
    await choose("Package", "Family · Option")
    expect(submitButton()).toBeDisabled()
    expect(screen.queryByText("0.00")).not.toBeInTheDocument()
    await choose("Package", "Standalone")
    await userEvent.click(submitButton())
    await waitFor(() => expect(state.mutateAsync).toHaveBeenCalledOnce())
  })

  it.each(["en", "ar"] as const)("requires explicit reselection after a price change (%s)", async (locale) => {
    state.locale = locale
    state.mutateAsync.mockRejectedValueOnce(new ApiError(409, "Price changed", {
      statusCode: 409, code: "PACKAGE_PRICE_CHANGED", message: "Price changed",
    }, "PACKAGE_PRICE_CHANGED"))
    const close = vi.fn()
    const copy = locale === "ar" ? arPackages : enPackages
    render(<SellPackageForm clientId="client" onClose={close} />)
    await choose(copy["packages.sell.package"], locale === "ar" ? "باقة" : "Standalone")
    await choose(copy["packages.sell.branch"], locale === "ar" ? "الفرع" : "Branch")
    const button = () => screen.getByRole("button", { name: copy["packages.sell.submit"] })
    await userEvent.click(button())
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(locale === "ar" ? /تغيّر.*سعر.*اختر/ : /price.*changed.*select/i))
    expect(button()).toBeDisabled()
    expect(screen.queryByText("220.00")).not.toBeInTheDocument()
    expect(state.refetchPackages).toHaveBeenCalledOnce()
    expect(state.refetchFamilies).toHaveBeenCalledOnce()
    expect(close).not.toHaveBeenCalled()
    expect(state.mutateAsync).toHaveBeenCalledOnce()
    const firstKey = state.mutateAsync.mock.calls[0][0].idempotencyKey
    // Refreshed catalog has changed. Reselecting it is a separate user action.
    state.packages = [{ ...standalone, finalPrice: 21000, discountAmount: 4000 }]
    await choose(copy["packages.sell.package"], locale === "ar" ? "باقة" : "Standalone")
    expect(screen.getByText("210.00")).toBeInTheDocument()
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(state.mutateAsync).toHaveBeenCalledOnce()
    await userEvent.click(button())
    await waitFor(() => expect(state.mutateAsync).toHaveBeenCalledTimes(2))
    expect(state.mutateAsync.mock.calls[1][0]).toMatchObject({ expectedTotalHalalas: 21000, idempotencyKey: firstKey })
  })

  it.each(["en", "ar"] as const)("blocks this dialog after a lost response followed by an already-used attempt key (%s)", async (locale) => {
    state.locale = locale
    state.mutateAsync
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockRejectedValueOnce(new ApiError(409, "Attempt already committed", {
        statusCode: 409, code: "PACKAGE_PURCHASE_KEY_REUSED", message: "Attempt already committed",
      }, "PACKAGE_PURCHASE_KEY_REUSED"))
    const close = vi.fn()
    const copy = locale === "ar" ? arPackages : enPackages
    const { rerender } = render(<SellPackageForm clientId="client" onClose={close} />)
    const button = () => screen.getByRole("button", { name: copy["packages.sell.submit"] })
    await choose(copy["packages.sell.package"], locale === "ar" ? "باقة" : "Standalone")
    await choose(copy["packages.sell.branch"], locale === "ar" ? "الفرع" : "Branch")
    await userEvent.click(button())
    await waitFor(() => expect(state.mutateAsync).toHaveBeenCalledOnce())
    const firstKey = state.mutateAsync.mock.calls[0][0].idempotencyKey
    state.packages = [{ ...standalone, finalPrice: 20000, discountAmount: 5000 }]
    rerender(<SellPackageForm clientId="client" onClose={close} />)
    await userEvent.click(button())
    await waitFor(() => expect(state.mutateAsync).toHaveBeenCalledTimes(2))
    expect(state.mutateAsync.mock.calls[1][0]).toMatchObject({ idempotencyKey: firstKey, expectedTotalHalalas: 20000 })
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(locale === "ar" ? /راجع.*المبيعات.*السابقة/ : /check.*past.*sales/i))
    expect(button()).toBeDisabled()
    expect(close).not.toHaveBeenCalled()
    // Changing selection/notes must not create a fresh attempt in this dialog.
    await choose(copy["packages.sell.package"], locale === "ar" ? "عائلة · باقة" : "Family · Option")
    fireEvent.change(screen.getByLabelText(copy["packages.sell.notes"]), { target: { value: "Another attempt" } })
    expect(screen.getByRole("alert")).toHaveTextContent(locale === "ar" ? /راجع.*المبيعات.*السابقة/ : /check.*past.*sales/i)
    expect(button()).toBeDisabled()
    fireEvent.click(button())
    expect(state.mutateAsync).toHaveBeenCalledTimes(2)
    expect(state.refetchPackages).not.toHaveBeenCalled()
    expect(state.refetchFamilies).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole("button", { name: copy["packages.sell.cancel"] }))
    expect(close).toHaveBeenCalledOnce()
  })

  it("explains unavailable prices in Arabic and blocks the sale", async () => {
    state.locale = "ar"
    Object.assign(state.packages[0], { finalPrice: "" })
    render(<SellPackageForm clientId="client" onClose={vi.fn()} />)
    await choose(arPackages["packages.sell.package"], "باقة")
    expect(screen.getByRole("alert")).toHaveTextContent("تعذّر تحديد سعر الباقة")
    expect(screen.getByRole("button", { name: arPackages["packages.sell.submit"] })).toBeDisabled()
  })
})

describe("sale preview adapter", () => {
  it("reads numeric wire strings without deriving discounts or changing halalas", () => {
    expect(resolveSalePreview({ kind: "standalone", option: {
      subtotal: "25000", discountAmount: "3000", finalPrice: "22000", vatRate: 0,
    } })).toEqual({ status: "available", subtotal: 25000, discountAmount: 3000, finalPrice: 22000, vatRate: 0, vatAmount: 0, total: 22000 })
  })

  it("uses only nested family prices even when obsolete flat prices are present", () => {
    const option = { ...standalone, subtotal: 0, discountAmount: 0, finalPrice: 0, price: { ...price } }
    expect(resolveSalePreview({ kind: "family", option, vatRate: 0.1 })).toMatchObject({ status: "available", subtotal: 25000, finalPrice: 22000, vatAmount: 2200, total: 24200 })
  })

  it.each(["subtotal", "discountAmount", "finalPrice"] as const)("rejects missing %s for either source", (field) => {
    const incomplete = { ...price, [field]: undefined }
    expect(resolveSalePreview({ kind: "standalone", option: incomplete })).toEqual({ status: "unavailable" })
    expect(resolveSalePreview({ kind: "family", option: { price: incomplete } })).toEqual({ status: "unavailable" })
  })

  it.each([null, undefined])("rejects a missing family price object (%s)", (missing) => {
    expect(resolveSalePreview({ kind: "family", option: { price: missing } })).toEqual({ status: "unavailable" })
  })

  it.each([false, {}, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])("rejects invalid halalas %s", (invalid) => {
    expect(resolveSalePreview({ kind: "standalone", option: { ...price, subtotal: invalid } })).toEqual({ status: "unavailable" })
  })

  it.each(["0x61a8", "0b110", "0o10", "2.5e4", "+25000", " 25000 "])("rejects non-decimal wire money %s", (subtotal) => {
    expect(resolveSalePreview({ kind: "standalone", option: { ...price, subtotal } })).toEqual({ status: "unavailable" })
  })

  it.each(["9007199254740991.1", "100.000000000000001", "0." + "0".repeat(330) + "1"])("rejects fractional wire halalas before lossy number conversion: %s", (amount) => {
    expect(resolveSalePreview({ kind: "standalone", option: { subtotal: amount, discountAmount: 0, finalPrice: amount } })).toEqual({ status: "unavailable" })
  })

  it.each([
    { subtotal: 25000, discountAmount: 3000, finalPrice: 23000 },
    { subtotal: 100, discountAmount: 101, finalPrice: 0 },
    { subtotal: 100, discountAmount: 0, finalPrice: 101 },
  ])("rejects inconsistent money %j for both catalog sources", (invalid) => {
    expect(resolveSalePreview({ kind: "standalone", option: invalid })).toEqual({ status: "unavailable" })
    expect(resolveSalePreview({ kind: "family", option: { price: invalid } })).toEqual({ status: "unavailable" })
  })

  it.each([
    { subtotal: 0, discountAmount: 0, finalPrice: 0 },
    { subtotal: 100, discountAmount: 100, finalPrice: 0 },
    { subtotal: "123.00", discountAmount: "0.00", finalPrice: "123.00" },
    { subtotal: 31234, discountAmount: 1234, finalPrice: 30000 },
  ])("preserves valid zero, discount and custom prices %j", (valid) => {
    expect(resolveSalePreview({ kind: "standalone", option: valid })).toMatchObject({ status: "available", total: Number(valid.finalPrice) })
    expect(resolveSalePreview({ kind: "family", option: { price: valid } })).toMatchObject({ status: "available", total: Number(valid.finalPrice) })
  })

  it.each(["0x1", "1e-2", " 0.1 ", 1.1])("rejects invalid VAT %s", (vatRate) => {
    expect(resolveSalePreview({ kind: "family", option: { price }, vatRate })).toEqual({ status: "unavailable" })
  })

  it("rejects an unsafe gross total even with safe net halalas", () => {
    expect(resolveSalePreview({ kind: "standalone", option: { subtotal: Number.MAX_SAFE_INTEGER, discountAmount: 0, finalPrice: Number.MAX_SAFE_INTEGER, vatRate: 0.1 } })).toEqual({ status: "unavailable" })
  })

  it("keeps absent legacy VAT at zero but rejects malformed configured VAT", () => {
    expect(resolveSalePreview({ kind: "standalone", option: price })).toMatchObject({ status: "available", vatRate: 0, total: 22000 })
    expect(resolveSalePreview({ kind: "family", option: { price }, vatRate: "" })).toEqual({ status: "unavailable" })
  })
})
