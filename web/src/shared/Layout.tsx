import { useLocation, NavLink, Outlet } from "react-router-dom"
import { setLayoutOwnsTitle, useBranding } from "./branding"
import { useEffect, useRef, useState } from "react"

interface LayoutProps {
  role: "admin" | "staff" | "dentist" | "patient"
  user: {
    role: string
    status: string
    fullName?: string
    email: string
  }
  signOut: () => Promise<void>
}

export function Layout({ role, user, signOut }: LayoutProps) {
  const { systemName, logoData, shortName } = useBranding()
  const location = useLocation()
  const currentPath = location.pathname
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const baseNavItems = [
    { path: "/", label: "Dashboard" },
    { path: "/profile", label: "Profile" },
  ] as const

  const adminNavItems = [
    { path: "/patients", label: "Patients" },
    { path: "/services", label: "Services" },
    { path: "/schedules", label: "Schedules & Blocks" },
    { path: "/system-settings", label: "System Settings" },
    { path: "/clinic-settings", label: "Clinic Settings" },
    { path: "/staff-accounts", label: "Staff Accounts" },
  ] as const

  const staffNavItems = [
    { path: "/appointments", label: "Appointments" },
    { path: "/queue", label: "Queue" },
    { path: "/schedules", label: "Schedules & Blocks" },
  ] as const

  const dentistNavItems = [
    { path: "/schedule", label: "My Schedule" },
  ] as const

  const getNavItems = () => {
    switch (role) {
      case "admin":
        return [...baseNavItems, ...adminNavItems]
      case "staff":
        return [...baseNavItems, ...staffNavItems]
      case "dentist":
        return [...baseNavItems, ...dentistNavItems]
      default:
        return baseNavItems
    }
  }

  const navItems = getNavItems()

  const roleLabel = role.charAt(0).toUpperCase() + role.slice(1)

  const systemNameRef = useRef(systemName)
  systemNameRef.current = systemName

  useEffect(() => {
    setLayoutOwnsTitle(true)
    return () => {
      setLayoutOwnsTitle(false)
      document.title = systemNameRef.current
    }
  }, [])

  useEffect(() => {
    const label =
      navItems.find((n) => n.path === currentPath)?.label ??
      "Dashboard"
    document.title = `${label} · ${systemName}`
  }, [currentPath, systemName, navItems])

  return (
    <div className="min-h-screen bg-background">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-surface border-r border-slate-200 transform transition-transform duration-300 ease-in-out ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        } md:translate-x-0`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <div className="flex items-center gap-3">
            <img
              src={logoData}
              alt={`${systemName} logo`}
              className="h-8 w-8 rounded-lg bg-primary"
            />
            <div className="flex flex-col">
              <p className="text-sm font-semibold text-text">{systemName}</p>
              <p className="text-xs text-muted">{shortName}</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" role="navigation" aria-label="Main navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) => `
                flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors
                ${isActive
                  ? "bg-primary/10 text-primary"
                  : "text-muted hover:bg-slate-100 hover:text-text"}
                focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent
              `}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-200">
          <button
            type="button"
            onClick={signOut}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted hover:bg-slate-100 hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Sign out
          </button>
        </div>
      </aside>

      {/* Main content area */}
      <div className="md:pl-64 flex flex-col min-h-screen">
        {/* Top bar */}
        <header className="sticky top-0 z-20 h-16 bg-surface border-b border-slate-200 px-4 md:px-6">
          <div className="flex h-full items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setSidebarOpen((o) => !o)}
                className="md:hidden p-2 rounded-lg text-muted hover:bg-slate-100 hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                aria-label="Toggle sidebar"
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
              <h1 className="text-sm font-semibold text-text">{roleLabel}</h1>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm text-muted">{user.fullName ?? user.email}</span>
              <span className="text-sm text-muted">
                {navItems.find((n) => n.path === currentPath)?.label ?? "Dashboard"}
              </span>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 p-4 md:p-6 overflow-y-auto" id="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export function Home() {
  return (
    <div className="max-w-2xl">
      <h2 className="text-xl font-semibold text-text">Welcome</h2>
      <p className="mt-2 text-sm text-muted">Please sign in to access the system.</p>
    </div>
  )
}
