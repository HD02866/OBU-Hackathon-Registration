import { useState } from 'react'
import { KeyRound, RefreshCw, SunMoon } from 'lucide-react'
import PortalLayout from '../../components/layout/PortalLayout.jsx'
import { useAuth } from '../../hooks/useAuth.js'
import { mapAuthError, requestPasswordReset } from '../../services/authService.js'

export default function StudentSettingsPage({ darkMode, setDarkMode }) {
  const { currentUser, refreshSession } = useAuth()
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const handlePasswordReset = async () => {
    if (!currentUser?.email) return
    setBusy(true)
    setError('')
    setFeedback('')
    try {
      await requestPasswordReset(currentUser.email)
      setFeedback(`Password reset email sent to ${currentUser.email}.`)
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  const handleRefresh = async () => {
    setBusy(true)
    setError('')
    setFeedback('')
    try {
      await refreshSession()
      setFeedback('Security session and role claims refreshed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <PortalLayout darkMode={darkMode} setDarkMode={setDarkMode} title="Settings">
      <div className="space-y-4 max-w-2xl">
        {feedback && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-[#22C55E]/30 text-xs text-emerald-700 dark:text-[#22C55E]">
            {feedback}
          </div>
        )}
        {error && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-500/30 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="p-5 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <SunMoon className="w-5 h-5 text-[#00D4FF]" />
            <div>
              <p className="text-sm font-bold text-gray-900 dark:text-[#F8FAFC]">Theme Appearance</p>
              <p className="text-xs text-gray-500 dark:text-[#94A3B8]">
                Currently using {darkMode ? 'Dark' : 'Light'} interface
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-[#172033] text-[#F8FAFC] border border-white/10 cursor-pointer"
          >
            Switch to {darkMode ? 'Light' : 'Dark'}
          </button>
        </div>

        <div className="p-5 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <KeyRound className="w-5 h-5 text-[#6366F1]" />
            <div>
              <p className="text-sm font-bold text-gray-900 dark:text-[#F8FAFC]">Password Security</p>
              <p className="text-xs text-gray-500 dark:text-[#94A3B8]">
                Send a password reset link to {currentUser?.email}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handlePasswordReset}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-[#00D4FF] text-[#080D18] cursor-pointer disabled:opacity-50"
          >
            Reset Password
          </button>
        </div>

        <div className="p-5 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <RefreshCw className="w-5 h-5 text-[#22C55E]" />
            <div>
              <p className="text-sm font-bold text-gray-900 dark:text-[#F8FAFC]">Security Claims Sync</p>
              <p className="text-xs text-gray-500 dark:text-[#94A3B8]">
                Refresh verified Firebase authentication token claims
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleRefresh}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-gray-100 dark:bg-[#172033] cursor-pointer"
          >
            Refresh Session
          </button>
        </div>
      </div>
    </PortalLayout>
  )
}
