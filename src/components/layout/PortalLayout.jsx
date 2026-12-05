import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  Compass,
  FolderGit2,
  FolderKanban,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Settings,
  Terminal,
  TrendingUp,
  User,
  Users,
  X,
} from 'lucide-react'
import DarkModeToggle from '../DarkModeToggle.jsx'
import BackgroundDecor from '../BackgroundDecor.jsx'
import NotificationBell from '../shared/NotificationBell.jsx'
import { APP_NAME, getRoleHomeRoute, ROLE_LABELS, ROUTES } from '../../config/constants.js'
import { useAuth } from '../../hooks/useAuth.js'
import { logoutUser } from '../../services/authService.js'
import { subscribeToUserConversations } from '../../services/messagingService.js'

const studentNav = [
  { to: ROUTES.STUDENT, label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: ROUTES.STUDENT_UPDATES, label: 'Community Updates', icon: Megaphone },
  { to: ROUTES.STUDENT_GROUP, label: 'My Group', icon: Users },
  { to: ROUTES.STUDENT_MESSAGES, label: 'Messages', icon: MessageSquare, badgeKey: 'messages' },
  { to: ROUTES.STUDENT_QUESTIONS, label: 'Questions & Suggestions', icon: HelpCircle },
  { to: ROUTES.STUDENT_PROJECTS, label: 'Projects', icon: FolderKanban },
  { to: ROUTES.STUDENT_PROGRESS, label: 'My Progress', icon: TrendingUp },
  { to: ROUTES.STUDENT_PROFILE, label: 'Profile', icon: User },
  { to: ROUTES.STUDENT_SETTINGS, label: 'Settings', icon: Settings },
  { to: ROUTES.GROUPS, label: 'Community Groups', icon: Compass },
]

const leaderNav = [
  { to: ROUTES.LEADER, label: 'Leader Workspace', icon: FolderGit2, end: true },
  { to: ROUTES.LEADER_UPDATES, label: 'Group Updates', icon: Megaphone },
  { to: ROUTES.LEADER_MESSAGES, label: 'Messages', icon: MessageSquare, badgeKey: 'messages' },
  { to: ROUTES.LEADER_QUESTIONS, label: 'Assigned Questions', icon: HelpCircle },
  { to: ROUTES.LEADER_PROJECTS, label: 'Projects', icon: FolderKanban },
  { to: ROUTES.GROUPS, label: 'Community Groups', icon: Compass },
]

export default function PortalLayout({ darkMode, setDarkMode, title, children }) {
  const navigate = useNavigate()
  const { profile, role, currentUser } = useAuth()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const [conversations, setConversations] = useState([])

  useEffect(() => {
    if (!currentUser?.uid) return undefined
    return subscribeToUserConversations(currentUser.uid, (list) => setConversations(list), () => {})
  }, [currentUser?.uid])

  const unreadMessages = useMemo(() => {
    const uid = currentUser?.uid
    if (!uid) return 0
    return conversations.reduce((sum, c) => sum + Number(c.unreadCounts?.[uid] ?? 0), 0)
  }, [conversations, currentUser?.uid])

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
  const navItems = role === 'leader' ? leaderNav : studentNav

  const navContent = (
    <nav className="space-y-1 p-3">
      {navItems.map(({ to, label, icon: Icon, end, badgeKey }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={() => setSidebarOpen(false)}
          className={({ isActive }) =>
            `flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
              isActive
                ? 'bg-gradient-to-r from-[#00D4FF]/15 to-[#6366F1]/15 text-cyan-700 dark:text-[#00D4FF] border border-[#00D4FF]/25'
                : 'text-gray-600 dark:text-[#94A3B8] hover:bg-gray-100 dark:hover:bg-[#172033]'
            }`
          }
        >
          <span className="flex items-center gap-3 min-w-0">
            <Icon className="w-4 h-4 shrink-0" />
            <span className="truncate">{label}</span>
          </span>
          {badgeKey === 'messages' && unreadMessages > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-[#22C55E] text-[#080D18]">
              {unreadMessages}
            </span>
          )}
        </NavLink>
      ))}
    </nav>
  )

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#080D18] text-gray-900 dark:text-[#F8FAFC] relative overflow-x-hidden transition-colors duration-300 isolate">
      <BackgroundDecor />

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 relative z-20 border-r border-gray-200/80 dark:border-white/10 bg-white/85 dark:bg-[#111827]/95 backdrop-blur-xl">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-gray-200/80 dark:border-white/10">
          <Link to={homeRoute} className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#00D4FF] to-[#6366F1] flex items-center justify-center shadow-md shadow-cyan-500/20">
              <Terminal className="w-4.5 h-4.5 text-[#080D18]" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-gray-900 dark:text-[#F8FAFC] leading-none">
                {APP_NAME}
              </p>
              <p className="text-[11px] text-cyan-600 dark:text-[#00D4FF] font-semibold mt-0.5">
                {ROLE_LABELS[role] || 'Member Portal'}
              </p>
            </div>
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto py-2">{navContent}</div>

        <div className="p-4 border-t border-gray-200/80 dark:border-white/10 text-xs text-gray-500 dark:text-[#94A3B8]">
          <p className="font-semibold text-gray-800 dark:text-[#F8FAFC] truncate">
            {profile?.fullName || currentUser?.email}
          </p>
          <p className="truncate mt-0.5">@{profile?.username || role || 'member'}</p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-[#111827] border-r border-gray-200 dark:border-white/10 flex flex-col z-10">
            <div className="h-16 px-4 flex items-center justify-between border-b border-gray-200 dark:border-white/10">
              <span className="font-extrabold text-sm text-gray-900 dark:text-[#F8FAFC]">
                {APP_NAME}
              </span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-[#172033] cursor-pointer"
                aria-label="Close navigation menu"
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
        <header className="sticky top-0 z-30 h-16 bg-white/85 dark:bg-[#111827]/90 backdrop-blur-xl border-b border-gray-200/80 dark:border-white/10 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-[#172033] cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-black text-gray-900 dark:text-[#F8FAFC] truncate">
                {title || ROLE_LABELS[role] || 'Member Portal'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-gray-100 dark:bg-[#172033] border border-gray-200 dark:border-white/10">
              <span className="text-xs font-semibold text-gray-800 dark:text-[#F8FAFC] max-w-[160px] truncate">
                {profile?.fullName || currentUser?.email}
              </span>
              {role && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide bg-[#00D4FF]/15 text-cyan-700 dark:text-[#00D4FF]">
                  {role}
                </span>
              )}
            </div>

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
              <span>{loggingOut ? 'Signing out…' : 'Logout'}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
          {children}
        </main>
      </div>
    </div>
  )
}
