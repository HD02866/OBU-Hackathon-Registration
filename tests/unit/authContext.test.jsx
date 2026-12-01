import { describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import { AuthProvider } from '../../src/contexts/AuthContext.jsx'
import { useAuth } from '../../src/hooks/useAuth.js'

const mocks = vi.hoisted(() => ({
  authCallback: null,
  profileCallback: null,
  profileErrorCallback: null,
}))

vi.mock('../../src/services/authService.js', () => ({
  subscribeToAuthToken: (cb) => {
    mocks.authCallback = cb
    return vi.fn()
  },
  refreshCurrentToken: vi.fn(),
}))

vi.mock('../../src/services/userService.js', () => ({
  subscribeToUserProfile: (_uid, onData, onError) => {
    mocks.profileCallback = onData
    mocks.profileErrorCallback = onError
    return vi.fn()
  },
}))

function Probe() {
  const auth = useAuth()
  return (
    <div>
      <span data-testid="loading">{String(auth.isLoading)}</span>
      <span data-testid="active">{String(auth.isActive)}</span>
      <span data-testid="role">{String(auth.role)}</span>
      <span data-testid="mismatch">{String(auth.hasRoleMismatch)}</span>
      <span data-testid="claimsErr">{String(auth.claimsError)}</span>
    </div>
  )
}

describe('AuthProvider claim & profile resolution', () => {
  it('stays loading while claims are pending, then resolves valid claims + matching profile', async () => {
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    )

    expect(screen.getByTestId('loading')).toHaveTextContent('true')

    let resolveClaims
    const pendingClaims = new Promise((res) => {
      resolveClaims = res
    })

    const fakeUser = {
      uid: 'u1',
      getIdTokenResult: vi.fn(() => pendingClaims),
    }

    await act(async () => {
      mocks.authCallback(fakeUser)
    })

    // Still loading while claims promise hasn't resolved
    expect(screen.getByTestId('loading')).toHaveTextContent('true')

    await act(async () => {
      resolveClaims({ claims: { role: 'student', accountStatus: 'active' } })
      await pendingClaims
    })

    await act(async () => {
      mocks.profileCallback({ uid: 'u1', role: 'student', accountStatus: 'active' })
    })

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('false')
      expect(screen.getByTestId('active')).toHaveTextContent('true')
      expect(screen.getByTestId('role')).toHaveTextContent('student')
      expect(screen.getByTestId('mismatch')).toHaveTextContent('false')
    })
  })

  it('captures claimsError and fails securely when getIdTokenResult rejects', async () => {
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    )

    const fakeUser = {
      uid: 'u2',
      getIdTokenResult: vi.fn().mockRejectedValue(new Error('Token fetch failed')),
    }

    await act(async () => {
      await mocks.authCallback(fakeUser)
    })

    await act(async () => {
      mocks.profileCallback({ uid: 'u2', role: 'admin', accountStatus: 'active' })
    })

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('false')
      expect(screen.getByTestId('active')).toHaveTextContent('false')
      expect(screen.getByTestId('role')).toHaveTextContent('null')
      expect(screen.getByTestId('claimsErr')).toHaveTextContent('Token fetch failed')
    })
  })
})
