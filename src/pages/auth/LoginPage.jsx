import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck } from 'lucide-react'
import PublicLayout from '../../components/layout/PublicLayout.jsx'
import { FormField, inputClass } from '../../components/ui/FormField.jsx'
import { ACCOUNT_STATUS, APP_NAME, getRoleHomeRoute, ROUTES } from '../../config/constants.js'
import { validateLoginForm } from '../../utils/validators.js'
import { loginWithEmail, mapAuthError } from '../../services/authService.js'

export default function LoginPage({ darkMode, setDarkMode }) {
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [fieldErrors, setFieldErrors] = useState({})
  const [errorMsg, setErrorMsg] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
    if (fieldErrors[name]) setFieldErrors((prev) => ({ ...prev, [name]: '' }))
    if (errorMsg) setErrorMsg('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')

    const validation = validateLoginForm(form)
    if (!validation.isValid) {
      setFieldErrors(validation.errors)
      return
    }

    setSubmitting(true)
    try {
      const { claims, profile } = await loginWithEmail(
        validation.normalized.email,
        validation.normalized.password
      )
      const status = profile.accountStatus
      if (status === ACCOUNT_STATUS.PENDING) {
        navigate(ROUTES.PENDING_APPROVAL, { replace: true })
        return
      }
      if (status !== ACCOUNT_STATUS.ACTIVE) {
        navigate(ROUTES.ACCOUNT_STATUS, { replace: true })
        return
      }

      const verifiedRole =
        claims?.role && profile?.role === claims.role ? claims.role : null
      const target = getRoleHomeRoute(verifiedRole)
      navigate(target || ROUTES.ACCOUNT_STATUS, { replace: true })
    } catch (err) {
      setErrorMsg(mapAuthError(err))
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
            <div className="text-center mb-7">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/25 mb-4">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <h1 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">
                Sign In to {APP_NAME}
              </h1>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1.5">
                Access for Students, Group Leaders, and Administrators
              </p>
            </div>

            {errorMsg && (
              <div
                className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 dark:bg-red-900/25 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300 text-sm"
                role="alert"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <FormField id="login-email" label="Email Address" icon={Mail} error={fieldErrors.email}>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="you@obu.edu.et"
                  className={inputClass}
                  autoComplete="email"
                  disabled={submitting}
                  required
                />
              </FormField>

              <FormField id="login-password" label="Password" icon={Lock} error={fieldErrors.password}>
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Enter your password"
                  className={`${inputClass} pr-10`}
                  autoComplete="current-password"
                  disabled={submitting}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </FormField>

              <div className="flex justify-end">
                <Link
                  to={ROUTES.FORGOT_PASSWORD}
                  className="text-xs font-semibold text-cyan-600 dark:text-cyan-400 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 px-6 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 shadow-lg shadow-cyan-500/20 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Signing In…</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Sign In</span>
                  </>
                )}
              </button>
            </form>

            <p className="mt-6 text-center text-xs text-gray-500 dark:text-gray-400">
              New to {APP_NAME}?{' '}
              <Link
                to={ROUTES.REGISTER}
                className="font-semibold text-cyan-600 dark:text-cyan-400 hover:underline"
              >
                Create student account →
              </Link>
            </p>
          </div>
        </div>
      </div>
    </PublicLayout>
  )
}
