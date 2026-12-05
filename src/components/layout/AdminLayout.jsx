import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  Bell,
  Compass,
  FolderGit2,
  HelpCircle,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Shield,
  Terminal,
  Users,
  X,
} from 'lucide-react'
import DarkModeToggle from '../DarkModeToggle.jsx'
import BackgroundDecor from '../BackgroundDecor.jsx'
import NotificationBell from '../shared/NotificationBell.jsx'
import { APP_NAME, ROUTES } from '../../config/constants.js'
import { useAuth } from '../../hooks/useAuth.js'
import { logoutUser } from '../../services/authService.js'

const adminNav = [
  { to: ROUTES.ADMIN, label: 'Overview', icon: LayoutDashboard, end: true },
  { to: ROUTES.ADMIN_STUDENTS, label: 'Students', icon: Users },
  { to: ROUTES.ADMIN_LEADERS, label: 'Group Leaders', icon: Shield },
  { to: ROUTES.ADMIN_GROUPS, label: 'Groups', icon: FolderGit2 },
  { to: ROUTES.ADMIN_PREFERENCES, label: 'Preferences & Assign', icon: ListChecks },
  { to: ROUTES.ADMIN_ANNOUNCEMENTS, label: 'Community Updates', icon: Megaphone },
  { to: ROUTES.ADMIN_MESSAGES, label: 'Messages', icon: MessageSquare },
  { to: ROUTES.ADMIN_QUESTIONS, label: 'Questions & Feedback', icon: HelpCircle },
  { to: ROUTES.ADMIN_NOTIFICATIONS, label: 'Notifications', icon: Bell },
  { to: ROUTES.GROUPS, label: 'Community Groups', icon: Compass },
]

export default function AdminLayout({ darkMode, setDarkMode, title, subtitle, children }) {
  const navigate = useNavigate()
  const { profile, currentUser } = useAuth()
  const [sidebarOpen, setSidebarOpen] = useState(false)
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

  const navContent = (
    <nav className="space-y-1 p-3">
      {adminNav.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={() => setSidebarOpen(false)}
          className={({ isActive }) =>
            `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
              isActive
                ? 'bg-gradient-to-r from-cyan-500/15 to-blue-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/25'
                : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5'
            }`
          }
        >
          <Icon className="w-4 h-4 shrink-0" />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  )

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#04060b] text-gray-900 dark:text-gray-100 relative overflow-x-hidden transition-colors duration-300 isolate">
      <BackgroundDecor />

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 relative z-20 border-r border-gray-200/80 dark:border-white/10 bg-white/80 dark:bg-gray-950/80 backdrop-blur-xl">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-gray-200/80 dark:border-white/10">
          <Link to={ROUTES.ADMIN} className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-md shadow-cyan-500/20">
              <Terminal className="w-4.5 h-4.5 text-white" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-gray-900 dark:text-white leading-none">
                {APP_NAME}
              </p>
              <p className="text-[11px] text-cyan-600 dark:text-cyan-400 font-semibold mt-0.5">
                Admin Console
              </p>
            </div>
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto py-3">{navContent}</div>

        <div className="p-4 border-t border-gray-200/80 dark:border-white/10 text-xs text-gray-500 dark:text-gray-400">
          <p className="font-semibold text-gray-800 dark:text-gray-200 truncate">
            {profile?.fullName || currentUser?.email}
          </p>
          <p className="truncate mt-0.5">@{profile?.username || 'admin'}</p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-gray-950 border-r border-gray-200 dark:border-white/10 flex flex-col z-10">
            <div className="h-16 px-4 flex items-center justify-between border-b border-gray-200 dark:border-white/10">
              <span className="font-extrabold text-sm text-gray-900 dark:text-white">
                {APP_NAME} Admin
              </span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-white/10 cursor-pointer"
                aria-label="Close sidebar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto py-2">{navContent}</div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        <header className="sticky top-0 z-30 h-16 bg-white/80 dark:bg-gray-950/80 backdrop-blur-xl border-b border-gray-200/80 dark:border-white/10 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10 cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-black text-gray-900 dark:text-white truncate">
                {title || 'Admin Dashboard'}
              </h1>
              {subtitle && (
                <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <NotificationBell />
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
              <span className="hidden sm:inline">{loggingOut ? 'Signing out…' : 'Logout'}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  )
}
