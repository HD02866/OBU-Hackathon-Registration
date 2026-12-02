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
import LeaderFoundationPage from './pages/roles/LeaderFoundationPage.jsx'
import StudentFoundationPage from './pages/roles/StudentFoundationPage.jsx'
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
          path={ROUTES.LEADER}
          element={
            <ProtectedRoute allowedRoles={[ROLES.LEADER]}>
              <LeaderFoundationPage darkMode={darkMode} setDarkMode={setDarkMode} />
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
