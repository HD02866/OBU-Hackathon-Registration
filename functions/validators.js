export const DEPARTMENTS = [
  'Computer Science',
  'Electrical and Computer Engineering',
  'Geographical Information System',
  'Software Engineering',
]

export const ACADEMIC_YEARS = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
  '5th Year',
]

export const ROLES = ['admin', 'leader', 'student']

export const ACCOUNT_STATUSES = [
  'pending',
  'active',
  'suspended',
  'inactive',
  'rejected',
]

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const USERNAME_RE = /^[a-z][a-z0-9_]{2,23}$/
const STUDENT_ID_RE = /^[A-Z0-9][A-Z0-9/_-]{4,29}$/

export function encodeStudentIdKey(studentIdUpper) {
  return Buffer.from(studentIdUpper, 'utf8').toString('base64url')
}

export function validateRegistrationInput(raw = {}) {
  const fullName = String(raw.fullName ?? '').trim().replace(/\s+/g, ' ')
  const studentId = String(raw.studentId ?? '').trim().toUpperCase()
  const department = String(raw.department ?? '').trim()
  const academicYear = String(raw.academicYear ?? '').trim()
  const email = String(raw.email ?? '').trim().toLowerCase()
  const username = String(raw.username ?? '').trim().toLowerCase()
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
    errors.department = 'Select a valid department.'
  }

  if (!ACADEMIC_YEARS.includes(academicYear)) {
    errors.academicYear = 'Select a valid academic year.'
  }

  if (!EMAIL_RE.test(email)) {
    errors.email = 'Enter a valid email address.'
  }

  if (!USERNAME_RE.test(username)) {
    errors.username =
      'Username must be 3–24 characters, start with a letter, and use only lowercase letters, numbers, or underscores.'
  }

  if (password.length < 8) {
    errors.password = 'Password must be at least 8 characters long.'
  } else if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password)) {
    errors.password = 'Password must include uppercase, lowercase, and at least one number.'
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
      studentIdKey: encodeStudentIdKey(studentId),
      department,
      academicYear,
      email,
      username,
      password,
    },
  }
}
