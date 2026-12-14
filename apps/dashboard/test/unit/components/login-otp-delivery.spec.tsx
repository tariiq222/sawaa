import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { ApiError } from "@sawaa/api-client"
import { LoginForm } from "@/components/features/login-form"

const api = vi.hoisted(() => ({ lookupUser: vi.fn(), requestDashboardOtp: vi.fn() }))
vi.mock("@sawaa/api-client", async importOriginal => ({
  ...await importOriginal<typeof import("@sawaa/api-client")>(),
  authApi: api,
}))
vi.mock("@/lib/api/auth", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/api/auth")>(),
  lookupUser: api.lookupUser,
}))
vi.mock("@/components/providers/auth-provider", () => ({ useAuth: () => ({ loginWithTokens: vi.fn() }) }))
vi.mock("@/components/locale-provider", () => ({ useLocale: () => ({ t: (key: string) => key, locale: "ar" }) }))
vi.mock("@/components/features/login/identifier-step", () => ({
  IdentifierStep: ({ onSubmit }: { onSubmit: (id: string) => void }) =>
    <button onClick={() => onSubmit("0501234567")}>identify</button>,
}))
vi.mock("@/components/features/login/method-step", () => ({
  MethodStep: ({ onSelectMethod }: { onSelectMethod: (method: "otp") => void }) =>
    <button onClick={() => onSelectMethod("otp")}>send</button>,
}))

describe("OTP request failure", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.requestDashboardOtp.mockRejectedValue(new ApiError(503, "provider failure", {}))
  })

  it.each([true, false])("explains failed delivery without exposing the provider, password=%s", async hasPassword => {
    api.lookupUser.mockResolvedValue({ exists: true, identifier: "+966501234567", hasPassword })
    render(<LoginForm />)
    fireEvent.click(screen.getByText("identify"))
    if (hasPassword) fireEvent.click(await screen.findByText("send"))
    await waitFor(() => expect(api.requestDashboardOtp).toHaveBeenCalled())
    expect(await screen.findByRole("alert")).toHaveTextContent("login.otp.deliveryUnavailable")
    expect(screen.queryByText("provider failure")).not.toBeInTheDocument()
    expect(screen.queryByText("login.otp.title")).not.toBeInTheDocument()
  })
})
