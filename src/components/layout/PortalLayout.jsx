import { Link, NavLink, useNavigate } from 'react-router-dom'
import { LogOut, Terminal, Users } from 'lucide-react'
import { useState } from 'react'
import DarkModeToggle from '../DarkModeToggle.jsx'
import BackgroundDecor from '../BackgroundDecor.jsx'
import { APP_NAME, getRoleHomeRoute, ROLE_LABELS, ROUTES } from '../../config/constants.js'
import { useAuth } from '../../hooks/useAuth.js'
import { logoutUser } from '../../services/authService.js'

export default function PortalLayout({ darkMode, setDarkMode, title, children }) {
  const navigate = useNavigate()
  const { profile, role, currentUser } = useAuth()
  const [loggingOut, setLoggingOut] = useState(false)

  const handleLogout = async () => {
    setLoggingOut(true)
    try {
      await logoutUser()
      navigate(ROUTES.LOGIN, { replace: true })
    } finally {
      setLoggingOut(false)
    }
  }

  const homeRoute = getRoleHomeRoute(role) || ROUTES.DASHBOARD

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#04060b] text-gray-900 dark:text-gray-100 relative overflow-x-hidden transition-colors duration-300 isolate">
      <BackgroundDecor />

      <header className="sticky top-0 z-30 bg-white/85 dark:bg-gray-950/85 backdrop-blur-xl border-b border-gray-200/80 dark:border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link to={homeRoute} className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-md shadow-cyan-500/20">
                <Terminal className="w-4.5 h-4.5 text-white" />
              </div>
              <div>
                <p className="text-sm font-extrabold text-gray-900 dark:text-white leading-none">
                  {APP_NAME}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  {title || ROLE_LABELS[role] || 'Member Portal'}
                </p>
              </div>
            </Link>

            <nav className="hidden md:flex items-center gap-1">
              <NavLink
                to={homeRoute}
                end
                className={({ isActive }) =>
                  `px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    isActive
                      ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                      : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10'
                  }`
                }
              >
                My Portal
              </NavLink>
              <NavLink
                to={ROUTES.GROUPS}
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    isActive
                      ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                      : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10'
                  }`
                }
              >
                <Users className="w-3.5 h-3.5" />
                <span>Community Groups</span>
              </NavLink>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-gray-100 dark:bg-white/10 border border-gray-200 dark:border-white/10">
              <span className="text-xs font-semibold text-gray-800 dark:text-gray-100 max-w-[160px] truncate">
                {profile?.fullName || currentUser?.email}
              </span>
              {role && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide bg-cyan-500/15 text-cyan-700 dark:text-cyan-300">
                  {role}
                </span>
              )}
            </div>

            <DarkModeToggle
              darkMode={darkMode}
              setDarkMode={setDarkMode}
              className="static top-auto right-auto shadow-none"
            />

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 border border-red-200 dark:border-red-500/20 transition-colors cursor-pointer disabled:opacity-60"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{loggingOut ? 'Signing out…' : 'Logout'}</span>
            </button>
          </div>
        </div>

        {/* Mobile sub-nav */}
        <div className="md:hidden border-t border-gray-200/70 dark:border-white/10 px-4 py-2 flex items-center gap-2">
          <NavLink
            to={homeRoute}
            end
            className={({ isActive }) =>
              `px-3 py-1.5 rounded-lg text-xs font-semibold ${
                isActive
                  ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                  : 'text-gray-600 dark:text-gray-300'
              }`
            }
          >
            My Portal
          </NavLink>
          <NavLink
            to={ROUTES.GROUPS}
            className={({ isActive }) =>
              `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                isActive
                  ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                  : 'text-gray-600 dark:text-gray-300'
              }`
            }
          >
            <Users className="w-3.5 h-3.5" />
            <span>Community Groups</span>
          </NavLink>
        </div>
      </header>

      <main className="flex-1 relative z-10 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
        {children}
      </main>
    </div>
  )
}
