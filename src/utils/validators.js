import { ACADEMIC_YEARS, DEPARTMENTS } from '../config/constants.js'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const USERNAME_RE = /^[a-z][a-z0-9_]{2,23}$/
const STUDENT_ID_RE = /^[A-Z0-9][A-Z0-9/_-]{4,29}$/

export function normalizeEmail(value) {
  return String(value ?? '').trim().toLowerCase()
}

export function normalizeUsername(value) {
  return String(value ?? '').trim().toLowerCase()
}

export function normalizeStudentId(value) {
  return String(value ?? '').trim().toUpperCase()
}

export function normalizeFullName(value) {
  return String(value ?? '').trim().replace(/\s+/g, ' ')
}

export function isValidEmail(value) {
  return EMAIL_RE.test(normalizeEmail(value))
}

export function getPasswordChecks(password = '') {
  return {
    minLength: password.length >= 8,
    hasUpper: /[A-Z]/.test(password),
    hasLower: /[a-z]/.test(password),
    hasDigit: /\d/.test(password),
  }
}

export function isStrongPassword(password = '') {
  const checks = getPasswordChecks(password)
  return checks.minLength && checks.hasUpper && checks.hasLower && checks.hasDigit
}

export function validateRegistrationForm(raw = {}) {
  const fullName = normalizeFullName(raw.fullName)
  const studentId = normalizeStudentId(raw.studentId)
  const department = String(raw.department ?? '').trim()
  const academicYear = String(raw.academicYear ?? '').trim()
  const email = normalizeEmail(raw.email)
  const username = normalizeUsername(raw.username)
  const password = String(raw.password ?? '')
  const confirmPassword = String(raw.confirmPassword ?? '')

  const errors = {}

  if (!fullName || fullName.length < 2 || fullName.length > 100) {
    errors.fullName = 'Full name must be between 2 and 100 characters.'
  }

  if (!STUDENT_ID_RE.test(studentId)) {
    errors.studentId = 'Enter a valid Student ID (5–30 characters, e.g. OBU/2021/CS/001).'
  }

  if (!DEPARTMENTS.includes(department)) {
    errors.department = 'Please select a valid department.'
  }

  if (!ACADEMIC_YEARS.includes(academicYear)) {
    errors.academicYear = 'Please select a valid academic year.'
  }

  if (!EMAIL_RE.test(email)) {
    errors.email = 'Please enter a valid email address.'
  }

  if (!USERNAME_RE.test(username)) {
    errors.username =
      'Username must be 3–24 chars, start with a letter, and contain only lowercase letters, numbers, or underscores.'
  }

  if (!isStrongPassword(password)) {
    errors.password =
      'Password must be at least 8 characters and include uppercase, lowercase, and a number.'
  }

  if (password !== confirmPassword) {
    errors.confirmPassword = 'Passwords do not match.'
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    normalized: {
      fullName,
      studentId,
      department,
      academicYear,
      email,
      username,
      password,
      confirmPassword,
    },
  }
}

export function validateLoginForm(raw = {}) {
  const email = normalizeEmail(raw.email)
  const password = String(raw.password ?? '')
  const errors = {}

  if (!EMAIL_RE.test(email)) {
    errors.email = 'Please enter a valid email address.'
  }
  if (!password) {
    errors.password = 'Password is required.'
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    normalized: { email, password },
  }
}
