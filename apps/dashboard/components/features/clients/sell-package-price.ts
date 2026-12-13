import { vatHalalas } from "@/lib/money"

interface PriceFields {
  subtotal?: unknown
  discountAmount?: unknown
  finalPrice?: unknown
}

type SalePriceSource =
  | { kind: "family"; option: { price?: PriceFields | null }; vatRate?: unknown }
  | { kind: "standalone"; option: PriceFields & { vatRate?: unknown } }

export type SalePreview =
  | { status: "unavailable" }
  | {
    status: "available"
    subtotal: number
    discountAmount: number
    finalPrice: number
    vatRate: number
    vatAmount: number
    total: number
  }

function nonnegativeNumber(value: unknown, wholeHalalas = false): number | undefined {
  if (typeof value !== "number" && typeof value !== "string") return undefined
  const decimal = wholeHalalas ? /^\d+(?:\.0+)?$/ : /^\d+(?:\.\d+)?$/
  if (typeof value === "string" && !decimal.test(value)) return undefined
  const number = Number(value)
  return Number.isFinite(number) && number >= 0 ? number : undefined
}

/** Read only the selected catalog response; never re-price an offer locally. */
export function resolveSalePreview(source: SalePriceSource | undefined): SalePreview {
  const unavailable = { status: "unavailable" } as const
  if (!source) return unavailable
  const price = source.kind === "family" ? source.option.price : source.option
  const subtotal = nonnegativeNumber(price?.subtotal, true)
  const discountAmount = nonnegativeNumber(price?.discountAmount, true)
  const finalPrice = nonnegativeNumber(price?.finalPrice, true)
  const rawVatRate = source.kind === "family" ? source.vatRate : source.option.vatRate
  // Older catalog responses omit VAT; preserve their zero-VAT behavior.
  const vatRate = rawVatRate === undefined ? 0 : nonnegativeNumber(rawVatRate)
  if (subtotal === undefined || discountAmount === undefined || finalPrice === undefined || vatRate === undefined) return unavailable
  if (![subtotal, discountAmount, finalPrice].every(Number.isSafeInteger)) return unavailable
  if (discountAmount > subtotal || finalPrice !== subtotal - discountAmount || vatRate > 1) return unavailable
  const vatAmount = vatHalalas(finalPrice, vatRate)
  const total = finalPrice + vatAmount
  if (!Number.isSafeInteger(total)) return unavailable
  return { status: "available", subtotal, discountAmount, finalPrice, vatRate, vatAmount, total }
}
