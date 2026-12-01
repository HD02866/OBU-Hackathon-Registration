import { useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { AlertTriangle, LogOut, RefreshCw } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth.js'
import { ACCOUNT_STATUS, getRoleHomeRoute, ROUTES } from '../../config/constants.js'
import { logoutUser } from '../../services/authService.js'

function FullscreenLoader({ message = 'Verifying session…' }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#04060b] relative overflow-hidden">
      <div className="relative flex flex-col items-center gap-4">
        <div className="relative w-12 h-12">
          <div className="absolute inset-0 rounded-full border-[3px] border-gray-200 dark:border-white/10" />
          <div className="absolute inset-0 rounded-full border-[3px] border-transparent border-t-cyan-500 animate-spin" />
        </div>
        <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">{message}</p>
      </div>
    </div>
  )
}

function SessionVerificationError({ message, onRetry }) {
  const [busy, setBusy] = useState(false)

  const handleRetry = async () => {
    setBusy(true)
    try {
      await onRetry()
    } finally {
      setBusy(false)
    }
  }

  const handleLogout = async () => {
    setBusy(true)
    try {
      await logoutUser()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#04060b] px-4">
      <div className="max-w-md w-full bg-white dark:bg-gray-900 rounded-3xl border border-gray-200 dark:border-white/10 shadow-2xl p-8 text-center space-y-4">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 mx-auto">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-black text-gray-900 dark:text-white">
          Session Verification Required
        </h1>
        <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
          {message}
        </p>
        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <button
            type="button"
            onClick={handleRetry}
            disabled={busy}
            className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-cyan-500 to-blue-600 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
            <span>Refresh Session</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            disabled={busy}
            className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold text-gray-700 dark:text-gray-200 bg-gray-100 dark:bg-white/10 cursor-pointer disabled:opacity-60"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  )
}

/**
 * Protects authenticated routes and enforces accountStatus + role + claims verification.
 * Client guards only control navigation UX; actual security is enforced by
 * Firestore Security Rules and Cloud Functions.
 */
export function ProtectedRoute({ allowedRoles, requireActive = true, children }) {
  const location = useLocation()
  const {
    isLoading,
    isAuthenticated,
    accountStatus,
    role,
    profile,
    hasValidClaims,
    hasRoleMismatch,
    claimsError,
    authError,
    refreshSession,
  } = useAuth()

  if (isLoading) {
    return <FullscreenLoader />
  }

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.LOGIN} state={{ from: location }} replace />
  }

  if (!requireActive) {
    return children
  }

  if (accountStatus === ACCOUNT_STATUS.PENDING) {
    return <Navigate to={ROUTES.PENDING_APPROVAL} replace />
  }

  if (accountStatus && accountStatus !== ACCOUNT_STATUS.ACTIVE) {
    return <Navigate to={ROUTES.ACCOUNT_STATUS} replace />
  }

  // Fail securely and recoverably (without looping to /login) if claims/profile are invalid or mismatched.
  if (claimsError || authError || !profile || !hasValidClaims || hasRoleMismatch || !role) {
    const reason = claimsError || authError
      ? 'We could not verify your security session with Firebase. Please refresh your session or sign in again.'
      : hasRoleMismatch
        ? 'Your security claims are syncing with an updated account role. Refresh your session to continue.'
        : 'Your account security claims are missing or invalid. Please refresh your session or contact an administrator.'

    return <SessionVerificationError message={reason} onRetry={refreshSession} />
  }

  const roleHome = getRoleHomeRoute(role)
  if (allowedRoles && !allowedRoles.includes(role)) {
    return <Navigate to={roleHome || ROUTES.ACCOUNT_STATUS} replace />
  }

  return children
}

/**
 * Prevents signed-in users from remaining on /login or /register unnecessarily,
 * without ever redirecting back onto /login (preventing redirect loops).
 */
export function PublicOnlyRoute({ children }) {
  const {
    isLoading,
    isAuthenticated,
    accountStatus,
    role,
    isActive,
  } = useAuth()

  if (isLoading) {
    return <FullscreenLoader message="Loading…" />
  }

  if (!isAuthenticated) {
    return children
  }

  if (accountStatus === ACCOUNT_STATUS.PENDING) {
    return <Navigate to={ROUTES.PENDING_APPROVAL} replace />
  }

  const target = isActive ? getRoleHomeRoute(role) : null
  if (target) {
    return <Navigate to={target} replace />
  }

  return <Navigate to={ROUTES.ACCOUNT_STATUS} replace />
}
