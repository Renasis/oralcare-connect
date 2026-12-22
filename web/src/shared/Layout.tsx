import { useState } from 'react'
import { Outlet, NavLink, useLocation } from 'react-router-dom'
import { useBranding } from './branding'

const navItems = [
  { path: '/', label: 'Dashboard' },
  { path: '/ui-preview', label: 'UI Preview' },
] as const

export function Layout() {
  const { systemName, logoData, shortName } = useBranding()
  const location = useLocation()
  const [navOpen, setNavOpen] = useState(false)

  const currentPath = location.pathname
  const currentItem = navItems.find((item) => currentPath === item.path)

  return (
    <div className="min-h-screen bg-background">
      {/* Sidebar backdrop (mobile) */}
      {navOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/30 md:hidden"
          onClick={() => setNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-40 w-64 bg-surface border-r border-slate-200
          transform transition-transform duration-200 ease-out
          md:translate-x-0
          ${navOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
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
              className={({ isActive }) => `
                flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors
                ${isActive
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted hover:bg-slate-100 hover:text-text'}
                focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent
              `}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* Main content area */}
      <div className="md:pl-64 flex flex-col min-h-screen">
        {/* Top bar */}
        <header className="sticky top-0 z-20 h-16 bg-surface border-b border-slate-200 px-4 md:px-6">
          <div className="flex h-full items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                type="button"
                className="md:hidden rounded-lg p-2 text-muted hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                onClick={() => setNavOpen(true)}
                aria-label="Open navigation menu"
                aria-expanded={navOpen}
                aria-controls="sidebar"
              >
                <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
              <h1 className="md:hidden text-sm font-semibold text-text">{systemName}</h1>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm text-muted">{currentItem?.label ?? 'Dashboard'}</span>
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
