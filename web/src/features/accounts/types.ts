export type AccountRole = "admin" | "staff" | "dentist" | "patient"

export type AccountStatus = "pending" | "active" | "rejected" | "disabled"

export interface AccountRecord {
  uid: string
  email: string
  role: AccountRole
  status: AccountStatus
  fullName: string
  createdAt: Date
  updatedAt: Date
  specialties?: string[]
}

export interface DentistRecord {
  uid: string
  displayName: string
  specialties: string[]
  active: boolean
}

export interface CreateAccountInput {
  fullName: string
  email: string
  role: "staff" | "dentist" | "patient"
  specialties?: string[]
}

export interface UpdateProfileInput {
  fullName: string
}

export interface ChangePasswordInput {
  currentPassword: string
  newPassword: string
}

export interface AccountServiceError {
  code: string
  message: string
}

export type AccountResult<T = void> = {
  success: true
  data: T
} | {
  success: false
  error: AccountServiceError
}
