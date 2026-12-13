import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, expect, it, vi } from "vitest"
import type { Role, User } from "@/lib/types/user"

const mocks = vi.hoisted(() => ({ mutateAsync: vi.fn(), success: vi.fn() }))
vi.mock("@/hooks/use-users", () => ({
  useUserMutations: () => ({ updateUserRoleMut: { mutateAsync: mocks.mutateAsync, isPending: false } }),
}))
vi.mock("@/components/locale-provider", () => ({ useLocale: () => ({ t: (key: string) => key }) }))
vi.mock("sonner", () => ({ toast: { success: mocks.success } }))

import { UserRoleEditor } from "@/components/features/users/user-role-editor"

const user: User = {
  id: "user-1", ref: 1, name: "Staff", email: "staff@example.test", phone: null,
  avatarUrl: null, gender: null, role: "EMPLOYEE", isActive: true,
  customRoleId: "outside-page", customRole: { id: "outside-page", name: "Outside page role" },
  createdAt: "2026-12-13T00:00:00Z", updatedAt: "2026-12-13T00:00:00Z",
}
const listedRole: Role = {
  id: "listed", name: "Listed role", isSystem: false, systemKey: null, permissions: [],
  permissionsCustomized: false, createdAt: "2026-12-13T00:00:00Z", updatedAt: "2026-12-13T00:00:00Z",
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.mutateAsync.mockResolvedValue(undefined)
})

it("renders and retains the assigned custom role absent from the fetched page", () => {
  render(<UserRoleEditor user={user} roles={[listedRole]} loading={false} />)
  expect(screen.getByRole("combobox")).toHaveValue("custom:outside-page")
  expect(screen.getByRole("option", { name: "Outside page role" })).toBeInTheDocument()
  expect(screen.getByRole("button", { name: "auditStaff.saveRole" })).toBeDisabled()
})

it("uses the fetched label once when the assigned role is present", () => {
  render(<UserRoleEditor user={user} roles={[{ ...listedRole, id: "outside-page", name: "Current label" }]} loading={false} />)
  expect(screen.getByRole("option", { name: "Current label" })).toHaveValue("custom:outside-page")
  expect(screen.queryByRole("option", { name: "Outside page role" })).not.toBeInTheDocument()
})

it("switches to a system role with an explicit null customRoleId", async () => {
  render(<UserRoleEditor user={user} roles={[listedRole]} loading={false} />)
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "ADMIN" } })
  fireEvent.click(screen.getByRole("button", { name: "auditStaff.saveRole" }))
  await waitFor(() => expect(mocks.mutateAsync).toHaveBeenCalledWith({ id: "user-1", role: "ADMIN", customRoleId: null }))
})

it("assigns a custom role without changing the built-in role payload", async () => {
  render(<UserRoleEditor user={user} roles={[listedRole]} loading={false} />)
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "custom:listed" } })
  fireEvent.click(screen.getByRole("button", { name: "auditStaff.saveRole" }))
  await waitFor(() => expect(mocks.mutateAsync).toHaveBeenCalledWith({ id: "user-1", customRoleId: "listed" }))
})
