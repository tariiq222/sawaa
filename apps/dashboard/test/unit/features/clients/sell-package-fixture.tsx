import { cleanup, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, expect, vi } from "vitest"
import type { PackageFamily } from "@sawaa/shared/types"
import type { SessionPackage } from "@/lib/types/package"
import { arPackages } from "@/lib/translations/ar.packages"
import { enPackages } from "@/lib/translations/en.packages"

const state = vi.hoisted(() => ({
  packages: [] as SessionPackage[], families: [] as PackageFamily[], locale: "en" as "ar" | "en",
  extraChoices: false, fetchPurchases: vi.fn(),
  mutateAsync: vi.fn(), refetchPackages: vi.fn(), refetchFamilies: vi.fn(),
}))
vi.mock("@/lib/api/package-purchases", () => ({ fetchClientPackagePurchases: state.fetchPurchases }))
vi.mock("@/hooks/use-packages", () => ({ usePackagesList: () => ({ packages: state.packages, isLoading: false, refetch: state.refetchPackages }) }))
vi.mock("@/hooks/use-package-families", () => ({ usePackageFamilies: () => ({ data: state.families, isLoading: false, refetch: state.refetchFamilies }) }))
vi.mock("@/hooks/use-branches", () => ({ useBranches: () => ({ branches: [{ id: "branch", nameAr: "الفرع", nameEn: "Branch", isActive: true }, ...(state.extraChoices ? [{ id: "other-branch", nameAr: "آخر", nameEn: "Other branch", isActive: true }] : [])], isLoading: false }) }))
vi.mock("@/hooks/use-organization-settings", () => ({ usePaymentSettings: () => ({ data: { payMethodCashEnabled: true, payMethodBankEnabled: state.extraChoices } }) }))
vi.mock("@/hooks/use-package-purchases", () => ({ useSellPackage: () => ({ mutateAsync: state.mutateAsync, isPending: false }) }))
vi.mock("@/components/locale-provider", () => ({
  useLocale: () => ({ locale: state.locale, t: (key: string) => (state.locale === "ar" ? arPackages : enPackages)[key] ?? key }),
}))
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

Object.assign(HTMLElement.prototype, {
  hasPointerCapture: () => false, setPointerCapture: () => undefined,
  releasePointerCapture: () => undefined, scrollIntoView: () => undefined,
})

const metadata = {
  nameAr: "باقة", nameEn: "Standalone", descriptionAr: null, descriptionEn: null,
  imageUrl: null, iconName: null, iconBgColor: null, discountType: "FIXED" as const,
  discountValue: 0, isActive: true, isPublic: true, sortOrder: 0, archivedAt: null,
  createdAt: "2026-12-13", updatedAt: "2026-12-13", items: [],
}
const price = { subtotal: 25000, discountAmount: 3000, finalPrice: 22000 }
const standalone: SessionPackage = {
  ...metadata, ...price, id: "single", vatRate: 0,
  familyId: null, ownerEmployeeId: null, modelVersion: "LEGACY", discountValue: "0",
  freeValue: 0, fullValue: 25000, groups: [], globalDiscount: { type: "NONE", value: 0 },
}
// This is the list-family wire shape: no flattened prices on the option.
const family: PackageFamily = {
  id: "family", nameAr: "عائلة", nameEn: "Family", isStandalone: false,
  isActive: true, isPublic: true, vatRate: 0,
  options: [{ ...metadata, id: "option", nameEn: "Option", familyId: "family", sessionCount: 2, price: { ...price, itemUnitPrices: [] } }],
}

async function choose(label: string, option: string) {
  await userEvent.click(screen.getByRole("combobox", { name: label }))
  await userEvent.click(await screen.findByRole("option", { name: option }))
}
function submitButton() { return screen.getByRole("button", { name: "Sell package" }) }
function expectPrice() {
  expect(screen.getByText("250.00")).toBeInTheDocument()
  expect(screen.getByText("30.00")).toBeInTheDocument()
  expect(screen.getByText("220.00")).toBeInTheDocument()
}

beforeEach(() => {
  state.packages = [structuredClone(standalone)]
  state.families = [structuredClone(family)]
  state.locale = "en"
  state.extraChoices = false
  state.fetchPurchases.mockReset().mockResolvedValue([])
  state.mutateAsync.mockReset().mockResolvedValue({})
  state.refetchPackages.mockReset().mockResolvedValue({ isError: false })
  state.refetchFamilies.mockReset().mockResolvedValue({ isError: false })
})
afterEach(cleanup)

export { state, choose, submitButton, expectPrice, standalone, family, price }
