import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ProtectedRoute, PublicOnlyRoute } from '../../src/components/guards/ProtectedRoute.jsx'
import { AuthContext } from '../../src/contexts/authContextValue.js'
import { ACCOUNT_STATUS, ROLES, ROUTES } from '../../src/config/constants.js'

function renderWithAuth(authValue, initialPath = ROUTES.ADMIN, allowedRoles = [ROLES.ADMIN]) {
  return render(
    <AuthContext.Provider value={authValue}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route
            path={ROUTES.ADMIN}
            element={
              <ProtectedRoute allowedRoles={allowedRoles}>
                <div>Admin Area</div>
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.LEADER}
            element={
              <ProtectedRoute allowedRoles={[ROLES.LEADER]}>
                <div>Leader Area</div>
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.STUDENT}
            element={
              <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
                <div>Student Area</div>
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.LOGIN}
            element={
              <PublicOnlyRoute>
                <div>Login Page</div>
              </PublicOnlyRoute>
            }
          />
          <Route path={ROUTES.PENDING_APPROVAL} element={<div>Pending Page</div>} />
          <Route path={ROUTES.ACCOUNT_STATUS} element={<div>Account Status Page</div>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  )
}

const baseAuth = {
  currentUser: { uid: 'u1' },
  claims: { role: ROLES.STUDENT, accountStatus: ACCOUNT_STATUS.ACTIVE },
  profile: { uid: 'u1', role: ROLES.STUDENT, accountStatus: ACCOUNT_STATUS.ACTIVE },
  role: ROLES.STUDENT,
  accountStatus: ACCOUNT_STATUS.ACTIVE,
  hasValidClaims: true,
  hasRoleMismatch: false,
  hasStatusMismatch: false,
  isLoading: false,
  isAuthenticated: true,
  isActive: true,
  isPending: false,
  isAdmin: false,
  isLeader: false,
  isStudent: true,
  claimsError: null,
  authError: null,
  refreshSession: vi.fn(),
}

describe('ProtectedRoute & PublicOnlyRoute role/claims/status enforcement', () => {
  it('shows loader during initial auth or claims loading', () => {
    renderWithAuth({ ...baseAuth, isLoading: true, claims: undefined })
    expect(screen.getByText(/verifying session/i)).toBeInTheDocument()
  })

  it('redirects unauthenticated visitors to /login and renders PublicOnlyRoute', () => {
    renderWithAuth({
      ...baseAuth,
      isAuthenticated: false,
      isActive: false,
      currentUser: null,
      claims: null,
      profile: null,
      role: null,
      accountStatus: null,
    })
    expect(screen.getByText('Login Page')).toBeInTheDocument()
  })

  it('blocks pending users from dashboards and sends to /pending-approval', () => {
    renderWithAuth({
      ...baseAuth,
      accountStatus: ACCOUNT_STATUS.PENDING,
      isActive: false,
      isPending: true,
    })
    expect(screen.getByText('Pending Page')).toBeInTheDocument()
  })

  it('blocks suspended, inactive, and rejected users from dashboards', () => {
    for (const status of [ACCOUNT_STATUS.SUSPENDED, ACCOUNT_STATUS.INACTIVE, ACCOUNT_STATUS.REJECTED]) {
      const { unmount } = renderWithAuth({
        ...baseAuth,
        accountStatus: status,
        isActive: false,
      })
      expect(screen.getByText('Account Status Page')).toBeInTheDocument()
      unmount()
    }
  })

  it('shows recoverable Session Verification error (no /login loop) when claims are missing', () => {
    renderWithAuth({
      ...baseAuth,
      claims: {},
      hasValidClaims: false,
      role: null,
      isActive: false,
    })
    expect(screen.getByText(/session verification required/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /refresh session/i })).toBeInTheDocument()
  })

  it('shows recoverable Session Verification error on claims retrieval error', () => {
    renderWithAuth({
      ...baseAuth,
      claims: null,
      claimsError: 'Network error fetching token',
      hasValidClaims: false,
      role: null,
      isActive: false,
    })
    expect(screen.getByText(/session verification required/i)).toBeInTheDocument()
  })

  it('shows recoverable Session Verification error on role/profile mismatch', () => {
    renderWithAuth({
      ...baseAuth,
      claims: { role: ROLES.STUDENT, accountStatus: ACCOUNT_STATUS.ACTIVE },
      profile: { role: ROLES.LEADER, accountStatus: ACCOUNT_STATUS.ACTIVE },
      hasRoleMismatch: true,
      role: null,
      isActive: false,
    })
    expect(screen.getByText(/session verification required/i)).toBeInTheDocument()
  })

  it('prevents PublicOnlyRoute redirect loop when authenticated user has missing/mismatched claims', () => {
    renderWithAuth(
      {
        ...baseAuth,
        claims: null,
        claimsError: 'Failed to load claims',
        hasValidClaims: false,
        role: null,
        isActive: false,
      },
      ROUTES.LOGIN
    )
    expect(screen.getByText('Account Status Page')).toBeInTheDocument()
  })

  it('redirects active student from /login via PublicOnlyRoute to /student', () => {
    renderWithAuth(baseAuth, ROUTES.LOGIN)
    expect(screen.getByText('Student Area')).toBeInTheDocument()
  })

  it('denies /admin for active student and redirects to /student', () => {
    renderWithAuth(baseAuth, ROUTES.ADMIN, [ROLES.ADMIN])
    expect(screen.getByText('Student Area')).toBeInTheDocument()
  })

  it('denies /admin for active leader and redirects to /leader', () => {
    renderWithAuth(
      {
        ...baseAuth,
        claims: { role: ROLES.LEADER, accountStatus: ACCOUNT_STATUS.ACTIVE },
        profile: { role: ROLES.LEADER, accountStatus: ACCOUNT_STATUS.ACTIVE },
        role: ROLES.LEADER,
        isLeader: true,
        isStudent: false,
      },
      ROUTES.ADMIN,
      [ROLES.ADMIN]
    )
    expect(screen.getByText('Leader Area')).toBeInTheDocument()
  })

  it('allows active admin onto /admin', () => {
    renderWithAuth(
      {
        ...baseAuth,
        claims: { role: ROLES.ADMIN, accountStatus: ACCOUNT_STATUS.ACTIVE },
        profile: { role: ROLES.ADMIN, accountStatus: ACCOUNT_STATUS.ACTIVE },
        role: ROLES.ADMIN,
        isAdmin: true,
        isStudent: false,
      },
      ROUTES.ADMIN,
      [ROLES.ADMIN]
    )
    expect(screen.getByText('Admin Area')).toBeInTheDocument()
  })
})
