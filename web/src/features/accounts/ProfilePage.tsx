import { useState } from "react"
import { useAuth } from "@/shared/AuthProvider"
import { useToast } from "@/shared/components/Toast"
import { Button } from "@/shared/components/Button"
import { Input } from "@/shared/components/Input"
import { FormField } from "@/shared/components/FormField"
import { Card } from "@/shared/components/Card"
import { updateProfile, changePassword } from "./api"
import type { UpdateProfileInput, ChangePasswordInput } from "./types"

interface ProfileFormErrors {
  fullName?: string
  currentPassword?: string
  newPassword?: string
  confirmPassword?: string
}

export default function ProfilePage() {
  const { user } = useAuth()
  const { showToast } = useToast()

  const [updateLoading, setUpdateLoading] = useState(false)
  const [changePasswordLoading, setChangePasswordLoading] = useState(false)

  const [fullName, setFullName] = useState(user?.fullName ?? "")
  const [displayFullName, setDisplayFullName] = useState(user?.fullName ?? "")
  const [profileErrors, setProfileErrors] = useState<ProfileFormErrors>({})

  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [passwordErrors, setPasswordErrors] = useState<ProfileFormErrors>({})

  const handleProfileSubmit = async (event: React.FormEvent) => {
    event.preventDefault()

    const errors: ProfileFormErrors = {}
    if (!fullName.trim()) {
      errors.fullName = "Full name is required."
    }
    setProfileErrors(errors)
    if (Object.keys(errors).length > 0) return

    setUpdateLoading(true)
    try {
      const input: UpdateProfileInput = { fullName: fullName.trim() }
      const result = await updateProfile(input)
      if (result.success) {
        setDisplayFullName(fullName.trim())
        showToast("Profile updated successfully.", "success")
        setProfileErrors({})
      } else {
        showToast(result.error.message, "danger")
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to update profile."
      showToast(message, "danger")
    } finally {
      setUpdateLoading(false)
    }
  }

  const handlePasswordChange = async (event: React.FormEvent) => {
    event.preventDefault()

    const errors: ProfileFormErrors = {}
    if (!currentPassword) errors.currentPassword = "Current password is required."
    if (!newPassword) errors.newPassword = "New password is required."
    else if (newPassword.length < 8) {
      errors.newPassword = "New password must be at least 8 characters."
    } else if (!/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      errors.newPassword = "New password must include at least one letter and one number."
    }
    if (!confirmPassword) errors.confirmPassword = "Confirm password is required."
    else if (confirmPassword !== newPassword) {
      errors.confirmPassword = "Confirm password does not match."
    }
    setPasswordErrors(errors)
    if (Object.keys(errors).length > 0) return

    setChangePasswordLoading(true)
    try {
      const input: ChangePasswordInput = {
        currentPassword,
        newPassword,
      }
      const result = await changePassword(input)
      if (result.success) {
        showToast("Password changed successfully.", "success")
        setCurrentPassword("")
        setNewPassword("")
        setConfirmPassword("")
        setPasswordErrors({})
      } else {
        showToast(result.error.message, "danger")
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to change password."
      showToast(message, "danger")
    } finally {
      setChangePasswordLoading(false)
    }
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-8 text-center">
        <div>
          <h2 className="mb-4 text-xl font-semibold text-text">Not authenticated</h2>
          <p className="text-sm text-muted">Please sign in to view your profile.</p>
        </div>
      </div>
    )
  }

  const roleLabel = user.role.charAt(0).toUpperCase() + user.role.slice(1)
  const statusLabel = user.status.charAt(0).toUpperCase() + user.status.slice(1)

  return (
    <div className="max-w-2xl space-y-6">
      <Card title="Profile">
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-muted">Full name</label>
              <p className="text-sm text-text">{displayFullName ?? "—"}</p>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-muted">Email</label>
              <p className="text-sm text-text">{user.email}</p>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-muted">Role</label>
              <p className="text-sm text-text">{roleLabel}</p>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-muted">Status</label>
              <p className="text-sm text-text">{statusLabel}</p>
            </div>
          </div>
        </div>
      </Card>

      <Card title="Edit full name">
        <form onSubmit={handleProfileSubmit} className="space-y-4">
          <FormField label="Full name" htmlFor="profile-full-name" required error={profileErrors.fullName}>
            <Input
              id="profile-full-name"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              invalid={!!profileErrors.fullName}
              required
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="outline" type="button">Cancel</Button>
            <Button variant="primary" type="submit" loading={updateLoading}>
              Save
            </Button>
          </div>
        </form>
      </Card>

      <Card title="Change password">
        <form onSubmit={handlePasswordChange} className="space-y-4">
          <FormField label="Current password" htmlFor="profile-current-password" required error={passwordErrors.currentPassword}>
            <Input
              id="profile-current-password"
              type="password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              invalid={!!passwordErrors.currentPassword}
              required
            />
          </FormField>
          <FormField label="New password" htmlFor="profile-new-password" required error={passwordErrors.newPassword} hint="At least 8 characters with one letter and one number.">
            <Input
              id="profile-new-password"
              type="password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              invalid={!!passwordErrors.newPassword}
              required
            />
          </FormField>
          <FormField label="Confirm new password" htmlFor="profile-confirm-password" required error={passwordErrors.confirmPassword}>
            <Input
              id="profile-confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              invalid={!!passwordErrors.confirmPassword}
              required
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="outline" type="button">Cancel</Button>
            <Button variant="primary" type="submit" loading={changePasswordLoading}>
              Change password
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
