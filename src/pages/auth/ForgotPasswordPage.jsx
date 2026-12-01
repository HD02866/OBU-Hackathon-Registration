import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, ArrowLeft, CheckCircle2, KeyRound, Loader2, Mail } from 'lucide-react'
import PublicLayout from '../../components/layout/PublicLayout.jsx'
import { FormField, inputClass } from '../../components/ui/FormField.jsx'
import { ROUTES } from '../../config/constants.js'
import { isValidEmail } from '../../utils/validators.js'
import { mapAuthError, requestPasswordReset } from '../../services/authService.js'

export default function ForgotPasswordPage({ darkMode, setDarkMode }) {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSent(false)

    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.')
      return
    }

    setSubmitting(true)
    try {
      await requestPasswordReset(email)
      setSent(true)
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <PublicLayout darkMode={darkMode} setDarkMode={setDarkMode}>
      <div className="max-w-md mx-auto px-4 py-14">
        <div className="relative bg-white/90 dark:bg-gray-900/75 backdrop-blur-2xl rounded-3xl border border-gray-200/80 dark:border-white/10 shadow-2xl overflow-hidden">
          <div className="h-1 w-full bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-500" />

          <div className="p-7 sm:p-9">
            <Link
              to={ROUTES.LOGIN}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 dark:text-gray-400 hover:text-cyan-600 dark:hover:text-cyan-400 mb-6"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Sign In
            </Link>

            <div className="text-center mb-6">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/25 mb-4">
                <KeyRound className="w-7 h-7" />
              </div>
              <h1 className="text-2xl font-black text-gray-900 dark:text-white">Reset Password</h1>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1.5">
                Enter your registered email to receive a Firebase password reset link.
              </p>
            </div>

            {sent && (
              <div className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-900/25 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-sm">
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                <span>
                  If an account exists for that email, a password reset link has been sent.
                </span>
              </div>
            )}

            {error && (
              <div
                className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 dark:bg-red-900/25 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300 text-sm"
                role="alert"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <FormField id="reset-email" label="Email Address" icon={Mail}>
                <input
                  id="reset-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@obu.edu.et"
                  className={inputClass}
                  disabled={submitting}
                  required
                />
              </FormField>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 px-6 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 shadow-lg shadow-cyan-500/20 transition-all cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Sending Link…</span>
                  </>
                ) : (
                  <span>Send Reset Email</span>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </PublicLayout>
  )
}
