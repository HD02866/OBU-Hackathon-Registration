import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  User,
  Hash,
  BookOpen,
  GraduationCap,
  Mail,
  AtSign,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ChevronDown,
  UserPlus,
} from 'lucide-react'
import PublicLayout from '../../components/layout/PublicLayout.jsx'
import { FormField, inputClass } from '../../components/ui/FormField.jsx'
import {
  ACADEMIC_YEARS,
  APP_MISSION,
  APP_NAME,
  DEPARTMENTS,
  ROUTES,
} from '../../config/constants.js'
import { getPasswordChecks, validateRegistrationForm } from '../../utils/validators.js'
import { registerStudent } from '../../services/registrationService.js'
import { mapAuthError } from '../../services/authService.js'

const INITIAL_FORM = {
  fullName: '',
  studentId: '',
  department: '',
  academicYear: '',
  email: '',
  username: '',
  password: '',
  confirmPassword: '',
}

export default function RegisterPage({ darkMode, setDarkMode }) {
  const navigate = useNavigate()
  const [form, setForm] = useState(INITIAL_FORM)
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const passwordChecks = getPasswordChecks(form.password)

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }))
    }
    if (formError) setFormError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setFormError('')

    const validation = validateRegistrationForm(form)
    if (!validation.isValid) {
      setFieldErrors(validation.errors)
      setFormError('Please correct the highlighted fields.')
      return
    }

    setSubmitting(true)
    try {
      await registerStudent(validation.normalized)
      navigate(ROUTES.PENDING_APPROVAL, { replace: true })
    } catch (err) {
      if (err?.fieldErrors) {
        setFieldErrors(err.fieldErrors)
      }
      const detailField = err?.details?.field
      if (detailField) {
        setFieldErrors((prev) => ({ ...prev, [detailField]: mapAuthError(err) }))
      }
      setFormError(mapAuthError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const selectClass = `${inputClass} pr-10 appearance-none cursor-pointer`

  return (
    <PublicLayout darkMode={darkMode} setDarkMode={setDarkMode}>
      <div className="max-w-lg mx-auto px-4 py-12">
        <div className="relative bg-white/90 dark:bg-gray-900/75 backdrop-blur-2xl rounded-3xl border border-gray-200/80 dark:border-white/10 shadow-2xl overflow-hidden">
          <div className="h-1 w-full bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-500" />

          <div className="p-7 sm:p-9">
            <div className="text-center mb-7">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/25 mb-4">
                <UserPlus className="w-7 h-7" />
              </div>
              <h1 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">
                Join {APP_NAME}
              </h1>
              <p className="text-xs font-semibold text-cyan-600 dark:text-cyan-400 mt-1">
                {APP_MISSION}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                New accounts start in <strong>pending</strong> status until reviewed by an administrator.
              </p>
            </div>

            {formError && (
              <div
                className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 dark:bg-red-900/25 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300 text-sm"
                role="alert"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <FormField id="fullName" label="Student Name" icon={User} error={fieldErrors.fullName}>
                <input
                  id="fullName"
                  name="fullName"
                  type="text"
                  value={form.fullName}
                  onChange={handleChange}
                  placeholder="Enter your full name"
                  className={inputClass}
                  disabled={submitting}
                  required
                />
              </FormField>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField id="studentId" label="Student ID" icon={Hash} error={fieldErrors.studentId}>
                  <input
                    id="studentId"
                    name="studentId"
                    type="text"
                    value={form.studentId}
                    onChange={handleChange}
                    placeholder="OBU/2021/CS/001"
                    className={inputClass}
                    disabled={submitting}
                    required
                  />
                </FormField>

                <FormField id="username" label="Username" icon={AtSign} error={fieldErrors.username}>
                  <input
                    id="username"
                    name="username"
                    type="text"
                    value={form.username}
                    onChange={handleChange}
                    placeholder="e.g. abebe_dev"
                    className={inputClass}
                    disabled={submitting}
                    autoComplete="username"
                    required
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField id="department" label="Department" icon={BookOpen} error={fieldErrors.department}>
                  <select
                    id="department"
                    name="department"
                    value={form.department}
                    onChange={handleChange}
                    className={selectClass}
                    disabled={submitting}
                    required
                  >
                    <option value="" disabled className="bg-white dark:bg-gray-900">
                      Select department
                    </option>
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept} className="bg-white dark:bg-gray-900">
                        {dept}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-gray-400 pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2" />
                </FormField>

                <FormField id="academicYear" label="Academic Year" icon={GraduationCap} error={fieldErrors.academicYear}>
                  <select
                    id="academicYear"
                    name="academicYear"
                    value={form.academicYear}
                    onChange={handleChange}
                    className={selectClass}
                    disabled={submitting}
                    required
                  >
                    <option value="" disabled className="bg-white dark:bg-gray-900">
                      Select year
                    </option>
                    {ACADEMIC_YEARS.map((yr) => (
                      <option key={yr} value={yr} className="bg-white dark:bg-gray-900">
                        {yr}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-gray-400 pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2" />
                </FormField>
              </div>

              <FormField id="email" label="Email Address" icon={Mail} error={fieldErrors.email}>
                <input
                  id="email"
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="student@obu.edu.et"
                  className={inputClass}
                  disabled={submitting}
                  autoComplete="email"
                  required
                />
              </FormField>

              <FormField id="password" label="Password" icon={Lock} error={fieldErrors.password}>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Create a strong password"
                  className={`${inputClass} pr-10`}
                  disabled={submitting}
                  autoComplete="new-password"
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

              <div className="grid grid-cols-2 gap-1.5 text-[11px] px-1">
                {[
                  { ok: passwordChecks.minLength, text: '8+ characters' },
                  { ok: passwordChecks.hasUpper, text: 'Uppercase letter' },
                  { ok: passwordChecks.hasLower, text: 'Lowercase letter' },
                  { ok: passwordChecks.hasDigit, text: 'At least 1 number' },
                ].map((rule) => (
                  <div
                    key={rule.text}
                    className={`flex items-center gap-1.5 ${
                      rule.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-500 dark:text-gray-400'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{rule.text}</span>
                  </div>
                ))}
              </div>

              <FormField
                id="confirmPassword"
                label="Confirm Password"
                icon={Lock}
                error={fieldErrors.confirmPassword}
              >
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  value={form.confirmPassword}
                  onChange={handleChange}
                  placeholder="Re-enter your password"
                  className={inputClass}
                  disabled={submitting}
                  autoComplete="new-password"
                  required
                />
              </FormField>

              <button
                type="submit"
                disabled={submitting}
                className="w-full mt-2 py-3.5 px-6 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 shadow-lg shadow-cyan-500/20 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Creating Account…</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>Submit Registration</span>
                  </>
                )}
              </button>
            </form>

            <p className="mt-6 text-center text-xs text-gray-500 dark:text-gray-400">
              Already have an account?{' '}
              <Link
                to={ROUTES.LOGIN}
                className="font-semibold text-cyan-600 dark:text-cyan-400 hover:underline"
              >
                Sign in here →
              </Link>
            </p>
          </div>
        </div>
      </div>
    </PublicLayout>
  )
}
