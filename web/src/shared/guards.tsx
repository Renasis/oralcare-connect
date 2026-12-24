import { Navigate } from "react-router-dom"
import { useAuth } from "./AuthProvider"

export function AdminGuard({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  if (!user || user.role !== "admin") {
    return <Navigate to="/unauthorized" replace />
  }
  return children
}

export function StaffGuard({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  if (!user || user.role !== "staff") {
    return <Navigate to="/unauthorized" replace />
  }
  return children
}

export function DentistGuard({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  if (!user || user.role !== "dentist") {
    return <Navigate to="/unauthorized" replace />
  }
  return children
}

export function StaffAdminGuard({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  if (!user || (user.role !== "admin" && user.role !== "staff")) {
    return <Navigate to="/unauthorized" replace />
  }
  return children
}