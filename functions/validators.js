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

export const GROUP_TRACKS = [
  'Web & Cloud Engineering',
  'AI & Data Science',
  'Mobile Development',
  'Systems & Cybersecurity',
  'General Innovation',
]

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const USERNAME_RE = /^[a-z][a-z0-9_]{2,23}$/
const STUDENT_ID_RE = /^[A-Z0-9][A-Z0-9/_-]{4,29}$/
const HTTPS_URL_RE = /^https:\/\/.+/i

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

export function validateAdminStudentUpdate(raw = {}) {
  const fullName = String(raw.fullName ?? '').trim().replace(/\s+/g, ' ')
  const department = String(raw.department ?? '').trim()
  const academicYear = String(raw.academicYear ?? '').trim()
  const bio = String(raw.bio ?? '').trim()

  const errors = {}
  if (!fullName || fullName.length < 2 || fullName.length > 100) {
    errors.fullName = 'Full name must be between 2 and 100 characters.'
  }
  if (!DEPARTMENTS.includes(department)) {
    errors.department = 'Select a valid department.'
  }
  if (!ACADEMIC_YEARS.includes(academicYear) && academicYear !== 'Staff') {
    errors.academicYear = 'Select a valid academic year.'
  }
  if (bio.length > 300) {
    errors.bio = 'Bio must be 300 characters or fewer.'
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    normalized: { fullName, department, academicYear, bio },
  }
}

export function validateLeaderProfileInput(raw = {}) {
  const introduction = String(raw.introduction ?? '').trim()
  const experience = String(raw.experience ?? '').trim()
  const groupDescription = String(raw.groupDescription ?? '').trim()
  const photoUrl = String(raw.photoUrl ?? '').trim()
  const rawSkills = Array.isArray(raw.skills)
    ? raw.skills
    : String(raw.skills ?? '')
        .split(',')
        .map((s) => s.trim())
  const skills = [...new Set(rawSkills.map((s) => String(s).trim()).filter(Boolean))].slice(0, 12)
  const capacity = Number(raw.capacity ?? 10)
  const isAvailableForPreference = Boolean(raw.isAvailableForPreference)

  const errors = {}
  if (introduction.length < 10 || introduction.length > 600) {
    errors.introduction = 'Introduction must be between 10 and 600 characters.'
  }
  if (experience.length > 600) {
    errors.experience = 'Experience must be 600 characters or fewer.'
  }
  if (groupDescription.length > 600) {
    errors.groupDescription = 'Group description must be 600 characters or fewer.'
  }
  if (photoUrl && (!HTTPS_URL_RE.test(photoUrl) || photoUrl.length > 500)) {
    errors.photoUrl = 'Photo URL must be a valid https:// URL (max 500 characters).'
  }
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100) {
    errors.capacity = 'Capacity must be a whole number between 1 and 100.'
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    normalized: {
      introduction,
      skills,
      experience,
      photoUrl,
      groupDescription,
      capacity,
      isAvailableForPreference,
    },
  }
}

export function validateGroupInput(raw = {}) {
  const name = String(raw.name ?? '').trim().replace(/\s+/g, ' ')
  const description = String(raw.description ?? '').trim()
  const track = String(raw.track ?? GROUP_TRACKS[0]).trim()
  const capacity = Number(raw.capacity ?? 10)
  const leaderUid = raw.leaderUid ? String(raw.leaderUid).trim() : null

  const errors = {}
  if (name.length < 3 || name.length > 80) {
    errors.name = 'Group name must be between 3 and 80 characters.'
  }
  if (description.length < 10 || description.length > 600) {
    errors.description = 'Description must be between 10 and 600 characters.'
  }
  if (!GROUP_TRACKS.includes(track)) {
    errors.track = 'Select a valid technical track.'
  }
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100) {
    errors.capacity = 'Capacity must be a whole number between 1 and 100.'
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    normalized: { name, description, track, capacity, leaderUid },
  }
}

export function validatePreferenceSubmissionInput(raw = {}) {
  const rawRanked = Array.isArray(raw.rankedLeaderIds) ? raw.rankedLeaderIds : []
  const cleaned = rawRanked.map((id) => String(id ?? '').trim()).filter(Boolean)
  const uniqueRanked = [...new Set(cleaned)]
  const notes = String(raw.notes ?? '').trim()

  const errors = {}
  if (cleaned.length !== uniqueRanked.length) {
    errors.rankedLeaderIds = 'Ranked choices must be distinct leaders.'
  } else if (uniqueRanked.length < 1 || uniqueRanked.length > 3) {
    errors.rankedLeaderIds = 'Select between 1 and 3 ranked leader preferences.'
  }
  if (notes.length > 300) {
    errors.notes = 'Optional notes must be 300 characters or fewer.'
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    normalized: {
      rankedLeaderIds: uniqueRanked,
      notes,
    },
  }
}
