export const APP_NAME = 'OBU Tech Builders'
export const APP_SUBTITLE = 'Community Collaboration & Student Management Platform'
export const APP_MISSION = 'Learn. Build. Share. Innovate. Grow.'
export const APP_ORG = 'Oda Bultum University · Computer Science Community'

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

export const ROLES = {
  ADMIN: 'admin',
  LEADER: 'leader',
  STUDENT: 'student',
}

export const ROLE_LABELS = {
  [ROLES.ADMIN]: 'Administrator',
  [ROLES.LEADER]: 'Group Leader',
  [ROLES.STUDENT]: 'Student Member',
}

export const ACCOUNT_STATUS = {
  PENDING: 'pending',
  ACTIVE: 'active',
  SUSPENDED: 'suspended',
  INACTIVE: 'inactive',
  REJECTED: 'rejected',
}

export const ROUTES = {
  HOME: '/',
  ABOUT: '/about',
  CONTACT: '/contact',
  REGISTER: '/register',
  LOGIN: '/login',
  FORGOT_PASSWORD: '/forgot-password',
  PENDING_APPROVAL: '/pending-approval',
  ACCOUNT_STATUS: '/account-status',
  DASHBOARD: '/dashboard',
  ADMIN: '/admin',
  ADMIN_STUDENTS: '/admin/students',
  ADMIN_LEADERS: '/admin/leaders',
  ADMIN_GROUPS: '/admin/groups',
  ADMIN_PREFERENCES: '/admin/preferences',
  ADMIN_ANNOUNCEMENTS: '/admin/announcements',
  ADMIN_MESSAGES: '/admin/messages',
  ADMIN_QUESTIONS: '/admin/questions',
  ADMIN_NOTIFICATIONS: '/admin/notifications',
  LEADER: '/leader',
  LEADER_UPDATES: '/leader/updates',
  LEADER_MESSAGES: '/leader/messages',
  LEADER_QUESTIONS: '/leader/questions',
  LEADER_PROJECTS: '/leader/projects',
  STUDENT: '/student',
  STUDENT_UPDATES: '/student/updates',
  STUDENT_GROUP: '/student/group',
  STUDENT_MESSAGES: '/student/messages',
  STUDENT_QUESTIONS: '/student/questions',
  STUDENT_PROJECTS: '/student/projects',
  STUDENT_PROGRESS: '/student/progress',
  STUDENT_PROFILE: '/student/profile',
  STUDENT_SETTINGS: '/student/settings',
  GROUPS: '/groups',
}

export function getRoleHomeRoute(role) {
  if (role === ROLES.ADMIN) return ROUTES.ADMIN
  if (role === ROLES.LEADER) return ROUTES.LEADER
  if (role === ROLES.STUDENT) return ROUTES.STUDENT
  return null
}
