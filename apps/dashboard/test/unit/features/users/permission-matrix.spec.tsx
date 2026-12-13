import { fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { Permission, Role, RolePermission } from "@/lib/types/user"

const mocks = vi.hoisted(() => ({ mutate: vi.fn(), canDo: vi.fn(), error: vi.fn() }))
vi.mock("@/hooks/use-users", () => ({
  useRoleMutations: () => ({ setPermsMut: { mutate: mocks.mutate, isPending: false } }),
}))
vi.mock("@/components/providers/auth-provider", () => ({ useAuth: () => ({ canDo: mocks.canDo }) }))
vi.mock("@/components/locale-provider", () => ({ useLocale: () => ({ t: (key: string) => key }) }))
vi.mock("sonner", () => ({ toast: { error: mocks.error } }))

import { PermissionMatrix } from "@/components/features/users/permission-matrix"

function permission(subject: string, action: string): RolePermission {
  return { id: `${subject}:${action}`, customRoleId: "role-1", subject, action, createdAt: "2026-12-13T00:00:00Z" }
}

function role(permissions: RolePermission[]): Role {
  return {
    id: "role-1", name: "Coordinator", isSystem: false, systemKey: null,
    permissionsCustomized: false, permissions,
    createdAt: "2026-12-13T00:00:00Z", updatedAt: "2026-12-13T00:00:00Z",
  }
}

const catalog: Permission[] = [{ id: "Booking:read", module: "Booking", action: "read" }]

describe("PermissionMatrix payload adapter", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.canDo.mockReturnValue(true)
  })

  it("adds the selected cell and preserves valid persisted permissions outside the displayed catalog", () => {
    render(<PermissionMatrix role={role([permission("PersonalData", "manage")])} allPermissions={catalog} />)
    fireEvent.click(screen.getByRole("checkbox"))
    expect(mocks.mutate).toHaveBeenCalledWith({
      roleId: "role-1", permissions: [
        { subject: "PersonalData", action: "manage" },
        { subject: "Booking", action: "read" },
      ],
    }, expect.any(Object))
  })

  it("removes only the selected cell and keeps every other valid grant", () => {
    render(<PermissionMatrix role={role([permission("Booking", "read"), permission("User", "update")])} allPermissions={catalog} />)
    expect(screen.getByRole("checkbox")).toBeChecked()
    fireEvent.click(screen.getByRole("checkbox"))
    expect(mocks.mutate).toHaveBeenCalledWith({
      roleId: "role-1", permissions: [{ subject: "User", action: "update" }],
    }, expect.any(Object))
  })

  it.each([
    ["LegacyResource", "read"], ["Booking", "legacyAction"], ["", "read"],
  ])("blocks replacement when a persisted permission cannot be represented: %s/%s", (subject, action) => {
    render(<PermissionMatrix role={role([permission(subject, action)])} allPermissions={catalog} />)
    fireEvent.click(screen.getByRole("checkbox"))
    expect(mocks.mutate).not.toHaveBeenCalled()
    expect(mocks.error).toHaveBeenCalledWith("users.roles.permError")
  })

  it("blocks unsupported catalog cells instead of sending a forced payload", () => {
    render(<PermissionMatrix role={role([])} allPermissions={[{ id: "legacy", module: "all", action: "manage" }]} />)
    fireEvent.click(screen.getByRole("checkbox"))
    expect(mocks.mutate).not.toHaveBeenCalled()
    expect(mocks.error).toHaveBeenCalledWith("users.roles.permError")
  })

  it("keeps the existing manage gate read-only", () => {
    mocks.canDo.mockReturnValue(false)
    render(<PermissionMatrix role={role([])} allPermissions={catalog} />)
    expect(screen.getByRole("checkbox")).toBeDisabled()
    fireEvent.click(screen.getByRole("checkbox"))
    expect(mocks.mutate).not.toHaveBeenCalled()
  })
})
