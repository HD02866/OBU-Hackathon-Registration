import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { AlertTriangle, Ban, Clock, LogOut, RefreshCw, ShieldAlert, UserX } from 'lucide-react'
import PublicLayout from '../../components/layout/PublicLayout.jsx'
import { ACCOUNT_STATUS, getRoleHomeRoute, ROUTES } from '../../config/constants.js'
import { useAuth } from '../../hooks/useAuth.js'
import { logoutUser } from '../../services/authService.js'

const STATUS_META = {
  [ACCOUNT_STATUS.PENDING]: {
    icon: Clock,
    badge: 'Pending Approval',
    title: 'Your Account Is Awaiting Approval',
    description:
      'Thank you for registering with OBU Tech Builders. An administrator must review and approve your registration before you can access community dashboards.',
    accent: 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/25',
  },
  [ACCOUNT_STATUS.SUSPENDED]: {
    icon: ShieldAlert,
    badge: 'Account Suspended',
    title: 'Access Temporarily Restricted',
    description:
      'Your account has been suspended by an administrator. Protected community features are currently blocked. Contact an OBU Tech Builders administrator for details.',
    accent: 'text-red-600 dark:text-red-400 bg-red-500/10 border-red-500/25',
  },
  [ACCOUNT_STATUS.INACTIVE]: {
    icon: UserX,
    badge: 'Account Inactive',
    title: 'Account Marked Inactive',
    description:
      'Your account is currently inactive and cannot access protected community resources. Contact an administrator if you need reactivation.',
    accent: 'text-gray-600 dark:text-gray-300 bg-gray-500/10 border-gray-500/25',
  },
  [ACCOUNT_STATUS.REJECTED]: {
    icon: Ban,
    badge: 'Registration Declined',
    title: 'Registration Request Was Not Approved',
    description:
      'Your registration request was declined by an administrator. Protected community access is denied.',
    accent: 'text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/25',
  },
  SESSION_ISSUE: {
    icon: AlertTriangle,
    badge: 'Verification Required',
    title: 'Unable to Verify Security Claims',
    description:
      'Your account appears active, but your security claims could not be verified or are out of sync. Refresh your session or sign out and sign back in.',
    accent: 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/25',
  },
}

export default function AccountStatusPage({ darkMode, setDarkMode }) {
  const navigate = useNavigate()
  const {
    isLoading,
    isAuthenticated,
    isActive,
    accountStatus,
    role,
    profile,
    claimsError,
    authError,
    refreshSession,
  } = useAuth()
  const [refreshing, setRefreshing] = useState(false)

  if (isLoading) {
    return (
      <PublicLayout darkMode={darkMode} setDarkMode={setDarkMode}>
        <div className="max-w-lg mx-auto px-4 py-20 text-center text-sm text-gray-500 dark:text-gray-400">
          Checking account status…
        </div>
      </PublicLayout>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.LOGIN} replace />
  }

  const roleHome = isActive ? getRoleHomeRoute(role) : null
  if (roleHome) {
    return <Navigate to={roleHome} replace />
  }

  const meta =
    accountStatus === ACCOUNT_STATUS.ACTIVE || !accountStatus
      ? STATUS_META.SESSION_ISSUE
      : STATUS_META[accountStatus] || STATUS_META[ACCOUNT_STATUS.INACTIVE]
  const Icon = meta.icon

  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      await refreshSession()
    } finally {
      setRefreshing(false)
    }
  }

  const handleLogout = async () => {
    await logoutUser()
    navigate(ROUTES.LOGIN, { replace: true })
  }

  const canRefresh =
    accountStatus === ACCOUNT_STATUS.PENDING ||
    accountStatus === ACCOUNT_STATUS.ACTIVE ||
    !accountStatus ||
    Boolean(claimsError || authError)

  return (
    <PublicLayout darkMode={darkMode} setDarkMode={setDarkMode}>
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-white/90 dark:bg-gray-900/75 backdrop-blur-2xl rounded-3xl border border-gray-200/80 dark:border-white/10 shadow-2xl p-8 text-center space-y-5">
          <div className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-bold uppercase tracking-wider ${meta.accent}`}>
            <Icon className="w-4 h-4" />
            <span>{meta.badge}</span>
          </div>

          <h1 className="text-2xl font-black text-gray-900 dark:text-white">{meta.title}</h1>

          <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
            {meta.description}
          </p>

          {(claimsError || authError) && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-800 dark:text-amber-300">
              {claimsError || authError}
            </div>
          )}

          {accountStatus === ACCOUNT_STATUS.REJECTED && profile?.rejectionReason && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
              <strong>Reason:</strong> {profile.rejectionReason}
            </div>
          )}

          {profile && (
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 text-left text-xs space-y-1.5">
              <p className="text-gray-700 dark:text-gray-200">
                <strong>Name:</strong> {profile.fullName}
              </p>
              <p className="text-gray-600 dark:text-gray-400">
                <strong>Student ID:</strong> {profile.studentId} · <strong>Username:</strong> @{profile.username}
              </p>
              <p className="text-gray-600 dark:text-gray-400">
                <strong>Department:</strong> {profile.department} ({profile.academicYear})
              </p>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            {canRefresh && (
              <button
                type="button"
                onClick={handleRefresh}
                disabled={refreshing}
                className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
                <span>{refreshing ? 'Checking…' : 'Refresh Status'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-semibold text-gray-700 dark:text-gray-200 bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/15 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    </PublicLayout>
  )
}
