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

export const ANNOUNCEMENT_CATEGORIES = [
  'General Announcement',
  'Group Announcement',
  'Community Information',
  'Group Information',
  'Important Notice',
  'Events',
]

export const QUESTION_CATEGORIES = [
  'Technical Question',
  'Group & Community',
  'Platform Feedback',
  'Feature Suggestion',
  'Other',
]

export const QUESTION_STATUSES = [
  'Submitted',
  'In Progress',
  'Resolved',
  'Reopened',
]

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const USERNAME_RE = /^[a-z][a-z0-9_]{2,23}$/
const STUDENT_ID_RE = /^[A-Z0-9][A-Z0-9/_-]{4,29}$/
const HTTPS_URL_RE = /^https:\/\/.+/i
const TRUSTED_STORAGE_BUCKETS = 'obu-hackathon-competition\\.(?:firebasestorage\\.app|appspot\\.com)'

export function isTrustedProfilePhotoUrl(
  rawUrl,
  { expectedUid = '', allowEmulatorStorageUrl = false } = {}
) {
  const value = String(rawUrl ?? '').trim()
  if (!value) return true
  if (value.length > 500) return false
  if (value.includes('..') || /%2e%2e/i.test(value)) return false

  const uidPart = expectedUid
    ? expectedUid.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    : '[^/%?#]+'
  const pathPattern = `users%2F${uidPart}%2Fprofile%2F(?!.*%2f)[^/?#]+`

  const prodRe = new RegExp(
    `^https://firebasestorage\\.googleapis\\.com/v0/b/${TRUSTED_STORAGE_BUCKETS}/o/${pathPattern}(\\?.*)?$`,
    'i'
  )
  if (prodRe.test(value)) return true

  if (allowEmulatorStorageUrl) {
    const emuRe = new RegExp(
      `^http://(?:127\\.0\\.0\\.1|localhost):9199/v0/b/${TRUSTED_STORAGE_BUCKETS}/o/${pathPattern}(\\?.*)?$`,
      'i'
    )
    if (emuRe.test(value)) return true
  }

  return false
}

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

function normalizeTagList(raw, maxItems = 12, maxLen = 40) {
  const items = Array.isArray(raw)
    ? raw
    : String(raw ?? '')
        .split(',')
        .map((s) => s.trim())
  return [...new Set(items.map((s) => String(s ?? '').trim().slice(0, maxLen)).filter(Boolean))].slice(
    0,
    maxItems
  )
}

export function validateStudentOwnProfileUpdate(raw = {}, options = {}) {
  const fullName = String(raw.fullName ?? '').trim().replace(/\s+/g, ' ')
  const department = String(raw.department ?? '').trim()
  const academicYear = String(raw.academicYear ?? '').trim()
  const bio = String(raw.bio ?? '').trim()
  const profilePhotoUrl = String(raw.profilePhotoUrl ?? '').trim()
  const skills = normalizeTagList(raw.skills, 15, 40)
  const interests = normalizeTagList(raw.interests, 15, 40)

  const errors = {}
  if (!fullName || fullName.length < 2 || fullName.length > 100) {
    errors.fullName = 'Full name must be between 2 and 100 characters.'
  }
  if (!DEPARTMENTS.includes(department)) {
    errors.department = 'Select a valid department.'
  }
  if (!ACADEMIC_YEARS.includes(academicYear)) {
    errors.academicYear = 'Select a valid academic year.'
  }
  if (bio.length > 300) {
    errors.bio = 'Biography must be 300 characters or fewer.'
  }
  if (profilePhotoUrl && !isTrustedProfilePhotoUrl(profilePhotoUrl, options)) {
    errors.profilePhotoUrl = options.allowEmulatorStorageUrl
      ? 'Profile photo URL must be a trusted Firebase Storage or local Storage Emulator upload URL for your account.'
      : 'Profile photo URL must be a trusted HTTPS Firebase Storage URL for your account.'
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    normalized: {
      fullName,
      department,
      academicYear,
      bio,
      profilePhotoUrl,
      skills,
      interests,
    },
  }
}

export function validateAnnouncementInput(raw = {}) {
  const title = String(raw.title ?? '').trim().replace(/\s+/g, ' ')
  const body = String(raw.body ?? '').trim()
  const category = String(raw.category ?? ANNOUNCEMENT_CATEGORIES[0]).trim()
  const scope = raw.scope === 'groups' ? 'groups' : 'community'
  const targetGroupIds = [
    ...new Set(
      (Array.isArray(raw.targetGroupIds) ? raw.targetGroupIds : [])
        .map((id) => String(id ?? '').trim())
        .filter(Boolean)
    ),
  ]
  const isPinned = Boolean(raw.isPinned)

  const errors = {}
  if (title.length < 3 || title.length > 140) {
    errors.title = 'Title must be between 3 and 140 characters.'
  }
  if (body.length < 10 || body.length > 3000) {
    errors.body = 'Announcement content must be between 10 and 3000 characters.'
  }
  if (!ANNOUNCEMENT_CATEGORIES.includes(category)) {
    errors.category = 'Select a valid announcement category.'
  }
  if (scope === 'groups' && targetGroupIds.length === 0) {
    errors.targetGroupIds = 'Select at least one target group.'
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    normalized: {
      title,
      body,
      category,
      scope,
      targetGroupIds: scope === 'community' ? [] : targetGroupIds,
      isPinned,
    },
  }
}

export function validateMessageInput(raw = {}) {
  const conversationId = String(raw.conversationId ?? '').trim()
  const body = String(raw.body ?? '').trim()
  const errors = {}
  if (!conversationId) {
    errors.conversationId = 'conversationId is required.'
  }
  if (body.length < 1 || body.length > 2000) {
    errors.body = 'Message must be between 1 and 2000 characters.'
  }
  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    normalized: { conversationId, body },
  }
}

export function validateQuestionInput(raw = {}) {
  const title = String(raw.title ?? '').trim().replace(/\s+/g, ' ')
  const category = String(raw.category ?? QUESTION_CATEGORIES[0]).trim()
  const description = String(raw.description ?? '').trim()

  const errors = {}
  if (title.length < 4 || title.length > 140) {
    errors.title = 'Title must be between 4 and 140 characters.'
  }
  if (!QUESTION_CATEGORIES.includes(category)) {
    errors.category = 'Select a valid category.'
  }
  if (description.length < 10 || description.length > 2500) {
    errors.description = 'Description must be between 10 and 2500 characters.'
  }
  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    normalized: { title, category, description },
  }
}

export function validateQuestionReplyInput(raw = {}) {
  const questionId = String(raw.questionId ?? '').trim()
  const body = String(raw.body ?? '').trim()
  const errors = {}
  if (!questionId) {
    errors.questionId = 'questionId is required.'
  }
  if (body.length < 2 || body.length > 2000) {
    errors.body = 'Reply must be between 2 and 2000 characters.'
  }
  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    normalized: { questionId, body },
  }
}

export function validateProjectInput(raw = {}) {
  const title = String(raw.title ?? '').trim().replace(/\s+/g, ' ')
  const description = String(raw.description ?? '').trim()
  const track = String(raw.track ?? GROUP_TRACKS[0]).trim()
  const groupId = raw.groupId ? String(raw.groupId).trim() : null

  const errors = {}
  if (title.length < 3 || title.length > 120) {
    errors.title = 'Project title must be between 3 and 120 characters.'
  }
  if (description.length < 10 || description.length > 1500) {
    errors.description = 'Project description must be between 10 and 1500 characters.'
  }
  if (!GROUP_TRACKS.includes(track)) {
    errors.track = 'Select a valid track.'
  }
  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    normalized: { title, description, track, groupId },
  }
}

export function validateProjectTaskInput(raw = {}) {
  const title = String(raw.title ?? '').trim().replace(/\s+/g, ' ')
  const assigneeUid = raw.assigneeUid ? String(raw.assigneeUid).trim() : ''
  const dueDate = raw.dueDate ? String(raw.dueDate).trim() : ''

  const errors = {}
  if (title.length < 2 || title.length > 140) {
    errors.title = 'Task title must be between 2 and 140 characters.'
  }
  if (!assigneeUid) {
    errors.assigneeUid = 'Select an assignee.'
  }
  if (dueDate && Number.isNaN(Date.parse(dueDate))) {
    errors.dueDate = 'Enter a valid due date.'
  }
  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    normalized: { title, assigneeUid, dueDate },
  }
}

export function validateBroadcastNotificationInput(raw = {}) {
  const title = String(raw.title ?? '').trim().replace(/\s+/g, ' ')
  const body = String(raw.body ?? '').trim()
  const targetGroupId = raw.targetGroupId ? String(raw.targetGroupId).trim() : null
  const link = String(raw.link ?? '/student/updates').trim().slice(0, 120)

  const errors = {}
  if (title.length < 3 || title.length > 120) {
    errors.title = 'Title must be between 3 and 120 characters.'
  }
  if (body.length < 5 || body.length > 600) {
    errors.body = 'Notification message must be between 5 and 600 characters.'
  }
  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    normalized: { title, body, targetGroupId, link },
  }
}
