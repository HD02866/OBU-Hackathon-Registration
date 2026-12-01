import { Link, NavLink } from 'react-router-dom'
import { Terminal, Menu, X } from 'lucide-react'
import { useState } from 'react'
import DarkModeToggle from '../DarkModeToggle.jsx'
import BackgroundDecor from '../BackgroundDecor.jsx'
import { APP_MISSION, APP_NAME, APP_ORG, ROUTES } from '../../config/constants.js'

const navItems = [
  { to: ROUTES.HOME, label: 'Home' },
  { to: ROUTES.ABOUT, label: 'About' },
  { to: ROUTES.CONTACT, label: 'Contact' },
]

export default function PublicLayout({ darkMode, setDarkMode, children }) {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#04060b] text-gray-900 dark:text-gray-100 relative overflow-x-hidden transition-colors duration-300 isolate">
      <BackgroundDecor type="auth" />

      <header className="sticky top-0 z-30 bg-white/80 dark:bg-gray-950/80 backdrop-blur-xl border-b border-gray-200/80 dark:border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to={ROUTES.HOME} className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-md shadow-cyan-500/20">
              <Terminal className="w-4.5 h-4.5 text-white" />
            </div>
            <div>
              <span className="font-extrabold text-sm sm:text-base tracking-tight text-gray-900 dark:text-white block leading-none">
                {APP_NAME}
              </span>
              <span className="text-[11px] text-cyan-600 dark:text-cyan-400 font-medium hidden sm:block mt-0.5">
                {APP_MISSION}
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === ROUTES.HOME}
                className={({ isActive }) =>
                  `px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                      : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2.5">
            <DarkModeToggle
              darkMode={darkMode}
              setDarkMode={setDarkMode}
              className="static top-auto right-auto shadow-none"
            />
            <Link
              to={ROUTES.LOGIN}
              className="hidden sm:inline-flex px-3.5 py-2 rounded-xl text-sm font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/10 transition-colors"
            >
              Sign In
            </Link>
            <Link
              to={ROUTES.REGISTER}
              className="hidden sm:inline-flex px-4 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 shadow-md shadow-cyan-500/20 transition-all"
            >
              Join Community
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="md:hidden p-2 rounded-xl text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10 cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-gray-200 dark:border-white/10 bg-white/95 dark:bg-gray-950/95 px-4 py-3 space-y-2">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === ROUTES.HOME}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `block px-3 py-2 rounded-lg text-sm font-medium ${
                    isActive
                      ? 'bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                      : 'text-gray-700 dark:text-gray-300'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="pt-2 flex gap-2 border-t border-gray-200 dark:border-white/10">
              <Link
                to={ROUTES.LOGIN}
                onClick={() => setMobileOpen(false)}
                className="flex-1 text-center py-2 rounded-xl text-sm font-semibold border border-gray-200 dark:border-white/15"
              >
                Sign In
              </Link>
              <Link
                to={ROUTES.REGISTER}
                onClick={() => setMobileOpen(false)}
                className="flex-1 text-center py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-cyan-500 to-blue-600"
              >
                Join
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1 relative z-10">{children}</main>

      <footer className="relative z-10 border-t border-gray-200/80 dark:border-white/10 bg-white/60 dark:bg-gray-950/60 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-gray-500 dark:text-gray-400">
          <span>{APP_ORG}</span>
          <span className="font-semibold text-cyan-600 dark:text-cyan-400">{APP_MISSION}</span>
          <span>© {new Date().getFullYear()} {APP_NAME}</span>
        </div>
      </footer>
    </div>
  )
}
