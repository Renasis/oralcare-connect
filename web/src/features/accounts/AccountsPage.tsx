import { useState, useCallback, useEffect } from "react"
import { useAuth } from "@/shared/AuthProvider"
import { useToast } from "@/shared/components/Toast"
import { Button } from "@/shared/components/Button"
import { Input } from "@/shared/components/Input"
import { Select } from "@/shared/components/Select"
import { FormField } from "@/shared/components/FormField"
import { Dialog } from "@/shared/components/Dialog"
import { Table, type TableColumn } from "@/shared/components/Table"
import { StatusBadge } from "@/shared/components/StatusBadge"
import { Card } from "@/shared/components/Card"
import { listAccounts, createAccount, disableAccount, enableAccount, updateAccountSpecialties } from "./api"
import type { AccountRecord } from "./types"

interface ConfirmTarget {
  uid: string
  fullName: string
  action: "enable" | "disable"
}

interface CreateForm {
  fullName: string
  email: string
  role: "staff" | "dentist"
  specialties: string
}

export default function AccountsPage() {
  const { user } = useAuth()
  const { showToast } = useToast()

  const [accounts, setAccounts] = useState<AccountRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [roleFilter, setRoleFilter] = useState<"all" | "staff" | "dentist">("all")
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false)
  const [createLoading, setCreateLoading] = useState(false)
const [confirmLoading, setConfirmLoading] = useState(false)
const [confirmTarget, setConfirmTarget] = useState<ConfirmTarget | null>(null)
const [editSpecialtiesOpen, setEditSpecialtiesOpen] = useState(false)
const [editSpecialtiesUid, setEditSpecialtiesUid] = useState<string | null>(null)
const [editSpecialtiesLoading, setEditSpecialtiesLoading] = useState(false)
const [specialtiesForm, setSpecialtiesForm] = useState("")

  const [createForm, setCreateForm] = useState<CreateForm>({
    fullName: "",
    email: "",
    role: "staff",
    specialties: "",
  })
  const [createErrors, setCreateErrors] = useState<Record<string, string>>({})

  const filteredAccounts = accounts.filter((a) => {
    if (roleFilter === "all") return true
    return a.role === roleFilter
  })

  const loadAccounts = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await listAccounts()
      if (result.success) {
        setAccounts(result.data)
      } else {
        setError(result.error.message)
        showToast(result.error.message, "danger")
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load accounts."
      setError(message)
      showToast(message, "danger")
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    loadAccounts()
  }, [loadAccounts])

  const handleCreateRoleChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    setCreateForm((prev) => ({ ...prev, role: event.target.value as "staff" | "dentist" }))
  }

  const handleCreateInputChange = (field: keyof CreateForm) => (event: React.ChangeEvent<HTMLInputElement>) => {
    setCreateForm((prev) => ({ ...prev, [field]: event.target.value }))
    if (createErrors[field]) {
      setCreateErrors((prev) => {
        const next = { ...prev }
        delete next[field]
        return next
      })
    }
  }

  const validateCreateForm = (): boolean => {
    const errors: Record<string, string> = {}
    if (!createForm.fullName.trim()) errors.fullName = "Full name is required."
    if (!createForm.email.trim()) errors.email = "Email is required."
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(createForm.email)) errors.email = "Enter a valid email address."
    if (createForm.role === "dentist") {
      const specialties = createForm.specialties.split(",").map((s) => s.trim()).filter(Boolean)
      if (specialties.length === 0) errors.specialties = "At least one specialty is required for dentist accounts."
    }
    setCreateErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleCreateSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!validateCreateForm()) return
    setCreateLoading(true)

    const input = {
      fullName: createForm.fullName.trim(),
      email: createForm.email.trim(),
      role: createForm.role,
      ...(createForm.role === "dentist" && {
        specialties: createForm.specialties.split(",").map((s) => s.trim()).filter(Boolean),
      }),
    }

    try {
      const result = await createAccount(input)
      if (result.success) {
        showToast(
          "Account created successfully. The account holder will receive a password-reset email to set their password.",
          "success",
        )
        setCreateDialogOpen(false)
        setCreateForm({ fullName: "", email: "", role: "staff", specialties: "" })
        setCreateErrors({})
        await loadAccounts()
      } else {
        showToast(result.error.message, "danger")
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to create account."
      showToast(message, "danger")
    } finally {
      setCreateLoading(false)
    }
  }

  const handleDisable = (account: AccountRecord) => {
    if (account.uid === user?.uid) {
      showToast("You cannot disable your own account.", "warning")
      return
    }
    setConfirmTarget({ uid: account.uid, fullName: account.fullName, action: "disable" })
    setConfirmDialogOpen(true)
  }

  const handleEnable = (account: AccountRecord) => {
    setConfirmTarget({ uid: account.uid, fullName: account.fullName, action: "enable" })
    setConfirmDialogOpen(true)
  }

  const handleEditSpecialties = (account: AccountRecord) => {
    if (account.role !== "dentist") return
    setEditSpecialtiesUid(account.uid)
    setSpecialtiesForm((account.specialties ?? []).join(","))
    setEditSpecialtiesOpen(true)
  }

  const handleConfirmSubmit = async () => {
    const target = confirmTarget
    if (!target) return
    setConfirmLoading(true)
    try {
      const result = target.action === "disable"
        ? await disableAccount(target.uid)
        : await enableAccount(target.uid)
      if (result.success) {
        showToast(`Account ${target.action}d successfully.`, "success")
        setConfirmDialogOpen(false)
        setConfirmTarget(null)
        await loadAccounts()
      } else {
        showToast(result.error.message, "danger")
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : `Failed to ${target.action} account.`
      showToast(message, "danger")
    } finally {
      setConfirmLoading(false)
    }
  }

  const handleEditSpecialtiesSubmit = async () => {
    if (!editSpecialtiesUid || !specialtiesForm.trim()) return
    setEditSpecialtiesLoading(true)
    try {
      const result = await updateAccountSpecialties(editSpecialtiesUid, specialtiesForm.split(",").map((s) => s.trim()).filter(Boolean))
      if (result.success) {
        showToast("Specialties updated successfully.", "success")
        setEditSpecialtiesOpen(false)
        setSpecialtiesForm("")
        await loadAccounts()
      } else {
        showToast(result.error?.message ?? "Failed to update specialties.", "danger")
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to update specialties.", "danger")
    } finally {
      setEditSpecialtiesLoading(false)
    }
  }

  const columns: TableColumn<AccountRecord>[] = [
    { key: "fullName", header: "Full name", render: (row: AccountRecord) => row.fullName },
    { key: "email", header: "Email", render: (row: AccountRecord) => row.email },
    { key: "role", header: "Role", render: (row: AccountRecord) => row.role.charAt(0).toUpperCase() + row.role.slice(1) },
    {
      key: "status",
      header: "Status",
      render: (row: AccountRecord) => (
        <StatusBadge status={row.status}>{row.status.charAt(0).toUpperCase() + row.status.slice(1)}</StatusBadge>
      ),
    },
    {
      key: "specialties",
      header: "Specialties",
      render: (row: AccountRecord) => (row.role === "dentist" ? (row.specialties ?? []).join(", ") : "-"),
    },
    {
      key: "actions",
      header: "Actions",
      render: (row: AccountRecord) => (
        <div className="flex items-center gap-2">
          {row.role === "dentist" ? (
            <>
              <Button variant="outline" size="sm" onClick={() => handleEditSpecialties(row)}>
                Edit specialties
              </Button>
              {row.status === "active"
                ? (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => handleDisable(row)}
                    disabled={row.uid === user?.uid}
                  >
                    Disable
                  </Button>
                )
                : (
                  <Button variant="outline" size="sm" onClick={() => handleEnable(row)}>
                    Enable
                  </Button>
                )}
            </>
          ) : (
            row.status === "active"
              ? (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => handleDisable(row)}
                  disabled={row.uid === user?.uid}
                >
                  Disable
                </Button>
              )
              : (
                <Button variant="outline" size="sm" onClick={() => handleEnable(row)}>
                  Enable
                </Button>
              )
          )}
        </div>
      ),
    },
  ]

      const target = confirmTarget

      return (
        <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Card title="Staff &amp; Dentist Accounts">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <label className="text-sm font-medium text-text">Filter by role</label>
              <Select
                options={[
                  { value: "all", label: "All" },
                  { value: "staff", label: "Staff" },
                  { value: "dentist", label: "Dentist" },
                ]}
                defaultValue="all"
                value={roleFilter}
                onChange={(event) => setRoleFilter(event.target.value as "all" | "staff" | "dentist")}
                className="w-40"
              />
            </div>
            <Button variant="primary" onClick={() => setCreateDialogOpen(true)}>Add account</Button>
          </div>

          <Table<AccountRecord>
            columns={columns}
            rows={filteredAccounts}
            rowKey={(row) => row.uid}
            loading={loading}
            error={error}
          />
        </Card>
      </div>

      <Dialog open={createDialogOpen} onClose={() => setCreateDialogOpen(false)} title="Create account">
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <FormField label="Full name" htmlFor="create-full-name" required error={createErrors.fullName}>
            <Input
              id="create-full-name"
              value={createForm.fullName}
              onChange={handleCreateInputChange("fullName")}
              invalid={!!createErrors.fullName}
              required
            />
          </FormField>

          <FormField label="Email" htmlFor="create-email" required error={createErrors.email}>
            <Input
              id="create-email"
              type="email"
              value={createForm.email}
              onChange={handleCreateInputChange("email")}
              invalid={!!createErrors.email}
              required
            />
          </FormField>

          <FormField label="Role" htmlFor="create-role" required error={createErrors.role}>
            <Select
              id="create-role"
              options={[
                { value: "staff", label: "Staff" },
                { value: "dentist", label: "Dentist" },
              ]}
              defaultValue="staff"
              value={createForm.role}
              onChange={handleCreateRoleChange}
              required
            />
          </FormField>

          {createForm.role === "dentist" && (
            <FormField label="Specialties" htmlFor="create-specialties" required error={createErrors.specialties} hint="Enter one or more specialties separated by commas.">
              <Input
                id="create-specialties"
                value={createForm.specialties}
                onChange={handleCreateInputChange("specialties")}
                invalid={!!createErrors.specialties}
                placeholder="e.g. cleaning, fillings, orthodontics"
              />
            </FormField>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCreateDialogOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit" loading={createLoading}>
              Create account
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={confirmDialogOpen} onClose={() => setConfirmDialogOpen(false)} title={`Confirm ${target?.action === "disable" ? "Disable" : "Enable"} account`}>
        <p className="mb-4 text-sm text-text">
          {target
            ? target.action === "disable"
              ? `Disable the account for <strong>${target.fullName}</strong>?`
              : `Enable the account for <strong>${target.fullName}</strong>?`
            : ""}
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setConfirmDialogOpen(false)}>Cancel</Button>
          <Button variant={target?.action === "disable" ? "danger" : "primary"} onClick={handleConfirmSubmit} loading={confirmLoading}>
            {target?.action === "disable" ? "Disable" : "Enable"}
          </Button>
        </div>
      </Dialog>

      <Dialog open={editSpecialtiesOpen} onClose={() => setEditSpecialtiesOpen(false)} title="Edit dentist specialties">
        <form onSubmit={(e) => { e.preventDefault(); handleEditSpecialtiesSubmit() }} className="space-y-4">
          <FormField label="Specialties" htmlFor="edit-specialties" hint="Enter one or more specialties separated by commas.">
            <Input
              id="edit-specialties"
              value={specialtiesForm}
              onChange={(e) => setSpecialtiesForm(e.target.value)}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditSpecialtiesOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit" loading={editSpecialtiesLoading}>Save</Button>
          </div>
        </form>
      </Dialog>
    </div>
  )
}
