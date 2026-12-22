import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom"
import { signInWithEmailAndPassword } from "firebase/auth"
import { sendPasswordResetEmail } from "firebase/auth"
import { BrandingProvider } from "./shared/branding"
import { AuthProvider, useAuth } from "./shared/AuthProvider"
import { ToastProvider } from "./shared/components/Toast"
import { LoginForm } from "./shared/components/LoginForm"
import { ForgotPasswordForm } from "./shared/components/ForgotPasswordForm"
import { Layout } from "./shared/Layout"
import { auth } from "./shared/firebase"

function checkAccess(user: import("./shared/AuthProvider").AuthUser | null): "admin" | "staff" | "dentist" | "unauthorized" | "patient-mobile" {
  if (!user) return "unauthorized"
  if (user.status !== "active") return "unauthorized"
  if (user.role === "patient") return "patient-mobile"
  if (user.role === "admin") return "admin"
  if (user.role === "staff") return "staff"
  if (user.role === "dentist") return "dentist"
  return "unauthorized"
}

function LoginPage() {
  return (
    <LoginForm
      onLogin={async (email: string, password: string) => {
        await signInWithEmailAndPassword(auth, email, password)
      }}
      onForgotPassword={() => {}}
    />
  )
}

function ForgotPasswordPage() {
  return (
    <ForgotPasswordForm
      onSendReset={async (email: string) => {
        await sendPasswordResetEmail(auth, email)
      }}
      onBackToLogin={() => {}}
    />
  )
}

function UnauthorizedPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-8 text-center">
      <h2 className="mb-4 text-xl font-semibold text-danger">Not authorized</h2>
      <p className="text-muted">
        Your account is not active, or you do not have permission to view this page.
      </p>
    </div>
  )
}

function PatientMobilePage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-8 text-center">
      <h2 className="mb-4 text-xl font-semibold text-text">Patient Portal</h2>
      <p className="text-muted">
        Use the Celestial Dental Clinic mobile app (Flutter) to manage your
        appointments, view records, and receive notifications.
      </p>
    </div>
  )
}

function ProtectedRoutes() {
  const { user, loading, signOut } = useAuth()

  if (loading) return null

  const access = checkAccess(user)

  if (access === "unauthorized") {
    return <Navigate to="/unauthorized" replace />
  }
  if (access === "patient-mobile") {
    return <Navigate to="/patient-mobile" replace />
  }

  return (
    <>
      <Route
        element={
          <Layout role={access} user={user!} signOut={signOut} />
        }
      >
        <Route index element={<DashboardPage role={access} />} />
        {access === "admin" && (
          <>
            <Route path="patients" element={<PlaceholderPage title="Patient Management" />} />
            <Route path="services" element={<PlaceholderPage title="Services" />} />
            <Route path="schedules" element={<PlaceholderPage title="Schedules & Blocks" />} />
            <Route path="system-settings" element={<PlaceholderPage title="System Settings" />} />
            <Route path="clinic-settings" element={<PlaceholderPage title="Clinic Settings" />} />
            <Route path="staff-accounts" element={<PlaceholderPage title="Staff Accounts" />} />
          </>
        )}
        {access === "staff" && (
          <>
            <Route path="appointments" element={<PlaceholderPage title="Appointments" />} />
            <Route path="queue" element={<PlaceholderPage title="Queue" />} />
          </>
        )}
        {access === "dentist" && (
          <>
            <Route path="schedule" element={<PlaceholderPage title="My Schedule" />} />
          </>
        )}
      </Route>
    </>
  )
}

function DashboardPage({ role }: { role: "admin" | "staff" | "dentist" }) {
  const title = role === "admin" ? "Admin Dashboard" : role === "staff" ? "Staff Dashboard" : "Dentist Dashboard"
  return (
    <div className="max-w-2xl">
      <h2 className="text-xl font-semibold text-text">{title}</h2>
      <p className="mt-2 text-sm text-muted">Placeholder dashboard for {role}.</p>
    </div>
  )
}

function PlaceholderPage({ title }: { title: string }) {
  return (
    <div className="max-w-2xl">
      <h2 className="text-xl font-semibold text-text">{title}</h2>
      <p className="mt-2 text-sm text-muted">Placeholder page — not yet implemented.</p>
    </div>
  )
}

export default function App() {
  return (
    <BrandingProvider>
      <AuthProvider>
        <ToastProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={
                <UnifiedRoot />
              } />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/unauthorized" element={<UnauthorizedPage />} />
              <Route path="/patient-mobile" element={<PatientMobilePage />} />
              <Route element={<ProtectedRoutes />} />
            </Routes>
          </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
    </BrandingProvider>
  )
}

function UnifiedRoot() {
  const { user, loading, notice } = useAuth()

  if (loading) return null

  return (
    <>
      {notice && <div className="mb-4 text-sm text-center text-danger">{notice}</div>}
      {!user ? <LoginPage /> : <ProtectedRoutes />}
    </>
  )
}
