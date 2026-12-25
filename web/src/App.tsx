import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useNavigate,
  useLocation,
} from "react-router-dom"
import { useEffect } from "react"
import { signInWithEmailAndPassword, sendPasswordResetEmail } from "firebase/auth"
import { BrandingProvider, useBranding } from "./shared/branding"
import { AuthProvider, useAuth } from "./shared/AuthProvider"
import { ToastProvider } from "./shared/components/Toast"
import { LoginForm } from "./shared/components/LoginForm"
import { ForgotPasswordForm } from "./shared/components/ForgotPasswordForm"
import { Layout } from "./shared/Layout"
import { AdminGuard, StaffGuard, DentistGuard, StaffAdminGuard } from "./shared/guards"
import { ErrorBoundary } from "./shared/ErrorBoundary"
import { ErrorFallback } from "./shared/ErrorFallback"
import { auth } from "./shared/firebase"
import AccountsPage from "./features/accounts/AccountsPage"
import ProfilePage from "./features/accounts/ProfilePage"
import SystemSettingsPage from "./features/system-settings/SystemSettingsPage"
import PatientsPage from "./features/patients/PatientsPage"
import NewPatientPage from "./features/patients/NewPatientPage"
import PendingPatientsPage from "./features/patients/PendingPatientsPage"
import ServicesPage from "./features/services/ServicesPage"
import ClinicSettingsPage from "./features/clinic-settings/ClinicSettingsPage"
import SchedulesPage from "./features/schedules/SchedulesPage"
import MySchedulePage from "./features/schedules/MySchedulePage"

function LoginPage() {
  const { user, notice, clearNotice } = useAuth()
  const { systemName, tagline, logoData } = useBranding()
  const navigate = useNavigate()

  useEffect(() => {
    if (user) {
      navigate("/")
    }
  }, [user, navigate])

  return (
    <div className="min-h-screen flex items-center justify-center p-8">
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <img
            src={logoData}
            alt={`${systemName} logo`}
            className="mb-3 h-14 w-14 rounded-xl bg-primary"
          />
          <h1 className="text-xl font-semibold text-text">{systemName}</h1>
          {tagline && (
            <p className="mt-1 text-sm text-muted">{tagline}</p>
          )}
        </div>
        {notice && (
          <div className="mb-4 text-sm text-center text-danger" role="alert">
            {notice}
          </div>
        )}
        <LoginForm
          onLogin={async (email: string, password: string) => {
            clearNotice()
            await signInWithEmailAndPassword(auth, email, password)
          }}
          onForgotPassword={() => {}}
        />
      </div>
    </div>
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
      <div>
        <h2 className="mb-4 text-xl font-semibold text-danger">Not authorized</h2>
        <p className="text-muted">
          Your account is not active, or you do not have permission to view this page.
        </p>
      </div>
    </div>
  )
}

function PatientMobilePage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-8 text-center">
      <div>
        <h2 className="mb-4 text-xl font-semibold text-text">Patient Portal</h2>
        <p className="text-muted">
          Use the clinic's mobile app (Flutter) to manage your appointments, view
          records, and receive notifications.
        </p>
      </div>
    </div>
  )
}

function NotFoundPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-8 text-center">
      <div>
        <h2 className="mb-2 text-xl font-semibold text-danger">Page not found</h2>
        <p className="text-muted">The page you are looking for does not exist.</p>
      </div>
    </div>
  )
}

function ProtectedLayout() {
  const { user, loading, signOut } = useAuth()
  const location = useLocation()

  if (loading) return null
  if (!user) return <Navigate to="/login" replace />
  if (user.status !== "active") return <Navigate to="/unauthorized" replace />
  if (
    user.role !== "admin" &&
    user.role !== "staff" &&
    user.role !== "dentist" &&
    !(user.role === "patient" && location.pathname === "/profile")
  ) {
    return <Navigate to="/patient-mobile" replace />
  }

  return <Layout role={user.role} user={user} signOut={signOut} />
}

function DashboardPage() {
  const { user } = useAuth()
  const role = user?.role
  const title =
    role === "admin" ? "Admin Dashboard" : role === "staff" ? "Staff Dashboard" : "Dentist Dashboard"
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
            <ErrorBoundary fallback={<ErrorFallback />}>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/unauthorized" element={<UnauthorizedPage />} />
                <Route path="/patient-mobile" element={<PatientMobilePage />} />

                <Route path="/" element={<ProtectedLayout />}>
                  <Route index element={<DashboardPage />} />
                  <Route
                    path="patients"
                    element={
                      <StaffAdminGuard>
                        <PatientsPage />
                      </StaffAdminGuard>
                    }
                  />
                  <Route
                    path="patients/new"
                    element={
                      <StaffAdminGuard>
                        <NewPatientPage />
                      </StaffAdminGuard>
                    }
                  />
                  <Route
                    path="patients/pending"
                    element={
                      <StaffAdminGuard>
                        <PendingPatientsPage />
                      </StaffAdminGuard>
                    }
                  />
                  <Route
                    path="services"
                    element={
                      <AdminGuard>
                        <ServicesPage />
                      </AdminGuard>
                    }
                  />
                  <Route
                    path="schedules"
                    element={
                      <StaffAdminGuard>
                        <SchedulesPage />
                      </StaffAdminGuard>
                    }
                  />
                  <Route
                    path="system-settings"
                    element={
                      <AdminGuard>
                        <SystemSettingsPage />
                      </AdminGuard>
                    }
                  />
                  <Route
                    path="clinic-settings"
                    element={
                      <AdminGuard>
                        <ClinicSettingsPage />
                      </AdminGuard>
                    }
                  />
                  <Route
                    path="staff-accounts"
                    element={
                      <AdminGuard>
                        <AccountsPage />
                      </AdminGuard>
                    }
                  />
                  <Route path="profile" element={<ProfilePage />} />
                  <Route
                    path="appointments"
                    element={
                      <StaffGuard>
                        <PlaceholderPage title="Appointments" />
                      </StaffGuard>
                    }
                  />
                  <Route
                    path="queue"
                    element={
                      <StaffGuard>
                        <PlaceholderPage title="Queue" />
                      </StaffGuard>
                    }
                  />
                  <Route
                    path="schedule"
                    element={
                      <DentistGuard>
                        <MySchedulePage />
                      </DentistGuard>
                    }
                  />
                </Route>

                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </ErrorBoundary>
          </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
    </BrandingProvider>
  )
}