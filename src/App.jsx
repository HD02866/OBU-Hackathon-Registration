import { useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { ROLES, ROUTES } from './config/constants.js'
import { ProtectedRoute, PublicOnlyRoute } from './components/guards/ProtectedRoute.jsx'

import HomePage from './pages/public/HomePage.jsx'
import AboutPage from './pages/public/AboutPage.jsx'
import ContactPage from './pages/public/ContactPage.jsx'
import RegisterPage from './pages/auth/RegisterPage.jsx'
import LoginPage from './pages/auth/LoginPage.jsx'
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage.jsx'
import AccountStatusPage from './pages/auth/AccountStatusPage.jsx'
import DashboardRedirectPage from './pages/dashboard/DashboardRedirectPage.jsx'
import AdminOverviewPage from './pages/admin/AdminOverviewPage.jsx'
import AdminStudentsPage from './pages/admin/AdminStudentsPage.jsx'
import AdminLeadersPage from './pages/admin/AdminLeadersPage.jsx'
import AdminGroupsPage from './pages/admin/AdminGroupsPage.jsx'
import AdminPreferencesPage from './pages/admin/AdminPreferencesPage.jsx'
import AdminAnnouncementsPage from './pages/admin/AdminAnnouncementsPage.jsx'
import AdminMessagesPage from './pages/admin/AdminMessagesPage.jsx'
import AdminQuestionsPage from './pages/admin/AdminQuestionsPage.jsx'
import AdminNotificationsPage from './pages/admin/AdminNotificationsPage.jsx'
import LeaderFoundationPage from './pages/roles/LeaderFoundationPage.jsx'
import LeaderUpdatesPage from './pages/leader/LeaderUpdatesPage.jsx'
import LeaderMessagesPage from './pages/leader/LeaderMessagesPage.jsx'
import LeaderQuestionsPage from './pages/leader/LeaderQuestionsPage.jsx'
import LeaderProjectsPage from './pages/leader/LeaderProjectsPage.jsx'
import StudentFoundationPage from './pages/roles/StudentFoundationPage.jsx'
import StudentUpdatesPage from './pages/student/StudentUpdatesPage.jsx'
import StudentGroupPage from './pages/student/StudentGroupPage.jsx'
import StudentMessagesPage from './pages/student/StudentMessagesPage.jsx'
import StudentQuestionsPage from './pages/student/StudentQuestionsPage.jsx'
import StudentProjectsPage from './pages/student/StudentProjectsPage.jsx'
import StudentProgressPage from './pages/student/StudentProgressPage.jsx'
import StudentProfilePage from './pages/student/StudentProfilePage.jsx'
import StudentSettingsPage from './pages/student/StudentSettingsPage.jsx'
import CommunityGroupsPage from './pages/community/CommunityGroupsPage.jsx'

function readInitialDarkMode() {
  try {
    const saved = localStorage.getItem('obu-dark-mode')
    if (saved !== null) return Boolean(JSON.parse(saved))
  } catch {
    // Ignore malformed localStorage value
  }
  return true
}

export default function App() {
  const [darkMode, setDarkMode] = useState(readInitialDarkMode)

  useEffect(() => {
    const root = document.documentElement
    if (darkMode) root.classList.add('dark')
    else root.classList.remove('dark')
    try {
      localStorage.setItem('obu-dark-mode', JSON.stringify(darkMode))
    } catch {
      // Ignore storage quota / privacy errors
    }
  }, [darkMode])

  return (
    <div className="transition-colors duration-300">
      <Routes>
        {/* Public Routes */}
        <Route path={ROUTES.HOME} element={<HomePage darkMode={darkMode} setDarkMode={setDarkMode} />} />
        <Route path={ROUTES.ABOUT} element={<AboutPage darkMode={darkMode} setDarkMode={setDarkMode} />} />
        <Route path={ROUTES.CONTACT} element={<ContactPage darkMode={darkMode} setDarkMode={setDarkMode} />} />

        <Route
          path={ROUTES.REGISTER}
          element={
            <PublicOnlyRoute>
              <RegisterPage darkMode={darkMode} setDarkMode={setDarkMode} />
            </PublicOnlyRoute>
          }
        />
        <Route
          path={ROUTES.LOGIN}
          element={
            <PublicOnlyRoute>
              <LoginPage darkMode={darkMode} setDarkMode={setDarkMode} />
            </PublicOnlyRoute>
          }
        />
        <Route
          path={ROUTES.FORGOT_PASSWORD}
          element={
            <PublicOnlyRoute>
              <ForgotPasswordPage darkMode={darkMode} setDarkMode={setDarkMode} />
            </PublicOnlyRoute>
          }
        />

        {/* Account Status Gates (Authenticated non-active users) */}
        <Route
          path={ROUTES.PENDING_APPROVAL}
          element={
            <ProtectedRoute requireActive={false}>
              <AccountStatusPage darkMode={darkMode} setDarkMode={setDarkMode} />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.ACCOUNT_STATUS}
          element={
            <ProtectedRoute requireActive={false}>
              <AccountStatusPage darkMode={darkMode} setDarkMode={setDarkMode} />
            </ProtectedRoute>
          }
        />

        {/* Active Role-Based Routes */}
        <Route
          path={ROUTES.DASHBOARD}
          element={
            <ProtectedRoute>
              <DashboardRedirectPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.ADMIN}
          element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
              <AdminOverviewPage darkMode={darkMode} setDarkMode={setDarkMode} />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.ADMIN_STUDENTS}
          element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
              <AdminStudentsPage darkMode={darkMode} setDarkMode={setDarkMode} />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.ADMIN_LEADERS}
          element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
              <AdminLeadersPage darkMode={darkMode} setDarkMode={setDarkMode} />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.ADMIN_GROUPS}
          element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
              <AdminGroupsPage darkMode={darkMode} setDarkMode={setDarkMode} />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.ADMIN_PREFERENCES}
          element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
              <AdminPreferencesPage darkMode={darkMode} setDarkMode={setDarkMode} />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.ADMIN_ANNOUNCEMENTS}
          element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
              <AdminAnnouncementsPage darkMode={darkMode} setDarkMode={setDarkMode} />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.ADMIN_MESSAGES}
          element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
              <AdminMessagesPage darkMode={darkMode} setDarkMode={setDarkMode} />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.ADMIN_QUESTIONS}
          element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
              <AdminQuestionsPage darkMode={darkMode} setDarkMode={setDarkMode} />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.ADMIN_NOTIFICATIONS}
          element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
              <AdminNotificationsPage darkMode={darkMode} setDarkMode={setDarkMode} />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.LEADER}
          element={
            <ProtectedRoute allowedRoles={[ROLES.LEADER]}>
              <LeaderFoundationPage darkMode={darkMode} setDarkMode={setDarkMode} />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.LEADER_UPDATES}
          element={
            <ProtectedRoute allowedRoles={[ROLES.LEADER]}>
              <LeaderUpdatesPage darkMode={darkMode} setDarkMode={setDarkMode} />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.LEADER_MESSAGES}
          element={
            <ProtectedRoute allowedRoles={[ROLES.LEADER]}>
              <LeaderMessagesPage darkMode={darkMode} setDarkMode={setDarkMode} />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.LEADER_QUESTIONS}
          element={
            <ProtectedRoute allowedRoles={[ROLES.LEADER]}>
              <LeaderQuestionsPage darkMode={darkMode} setDarkMode={setDarkMode} />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.LEADER_PROJECTS}
          element={
            <ProtectedRoute allowedRoles={[ROLES.LEADER]}>
              <LeaderProjectsPage darkMode={darkMode} setDarkMode={setDarkMode} />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.STUDENT}
          element={
            <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
              <StudentFoundationPage darkMode={darkMode} setDarkMode={setDarkMode} />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.STUDENT_UPDATES}
          element={
            <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
              <StudentUpdatesPage darkMode={darkMode} setDarkMode={setDarkMode} />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.STUDENT_GROUP}
          element={
            <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
              <StudentGroupPage darkMode={darkMode} setDarkMode={setDarkMode} />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.STUDENT_MESSAGES}
          element={
            <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
              <StudentMessagesPage darkMode={darkMode} setDarkMode={setDarkMode} />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.STUDENT_QUESTIONS}
          element={
            <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
              <StudentQuestionsPage darkMode={darkMode} setDarkMode={setDarkMode} />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.STUDENT_PROJECTS}
          element={
            <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
              <StudentProjectsPage darkMode={darkMode} setDarkMode={setDarkMode} />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.STUDENT_PROGRESS}
          element={
            <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
              <StudentProgressPage darkMode={darkMode} setDarkMode={setDarkMode} />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.STUDENT_PROFILE}
          element={
            <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
              <StudentProfilePage darkMode={darkMode} setDarkMode={setDarkMode} />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.STUDENT_SETTINGS}
          element={
            <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
              <StudentSettingsPage darkMode={darkMode} setDarkMode={setDarkMode} />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.GROUPS}
          element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.LEADER, ROLES.STUDENT]}>
              <CommunityGroupsPage darkMode={darkMode} setDarkMode={setDarkMode} />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to={ROUTES.HOME} replace />} />
      </Routes>
    </div>
  )
}
