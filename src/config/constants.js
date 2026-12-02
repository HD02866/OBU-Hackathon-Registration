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
  LEADER: '/leader',
  STUDENT: '/student',
  GROUPS: '/groups',
}

export function getRoleHomeRoute(role) {
  if (role === ROLES.ADMIN) return ROUTES.ADMIN
  if (role === ROLES.LEADER) return ROUTES.LEADER
  if (role === ROLES.STUDENT) return ROUTES.STUDENT
  return null
}
