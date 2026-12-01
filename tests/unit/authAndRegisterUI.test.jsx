import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import RegisterPage from '../../src/pages/auth/RegisterPage.jsx'
import LoginPage from '../../src/pages/auth/LoginPage.jsx'
import ForgotPasswordPage from '../../src/pages/auth/ForgotPasswordPage.jsx'

vi.mock('../../src/services/registrationService.js', () => ({
  registerStudent: vi.fn(),
}))

vi.mock('../../src/services/authService.js', () => ({
  loginWithEmail: vi.fn(),
  requestPasswordReset: vi.fn(),
  mapAuthError: (err) => err?.message || 'Auth error',
}))

import { registerStudent } from '../../src/services/registrationService.js'
import { loginWithEmail, requestPasswordReset } from '../../src/services/authService.js'

describe('Auth & Registration Pages', () => {
  it('shows validation errors on RegisterPage and blocks invalid submission', async () => {
    render(
      <MemoryRouter>
        <RegisterPage darkMode={true} setDarkMode={vi.fn()} />
      </MemoryRouter>
    )

    fireEvent.click(screen.getByRole('button', { name: /submit registration/i }))
    expect(await screen.findByText(/please correct the highlighted fields/i)).toBeInTheDocument()
    expect(registerStudent).not.toHaveBeenCalled()
  })

  it('submits valid registration via registerStudent service', async () => {
    registerStudent.mockResolvedValueOnce({ uid: 'u1', accountStatus: 'pending' })

    render(
      <MemoryRouter>
        <RegisterPage darkMode={true} setDarkMode={vi.fn()} />
      </MemoryRouter>
    )

    fireEvent.change(screen.getByLabelText(/student name/i), { target: { value: 'Bona Tadesse' } })
    fireEvent.change(screen.getByLabelText(/student id/i), { target: { value: 'OBU/2022/CS/010' } })
    fireEvent.change(screen.getByLabelText(/username/i), { target: { value: 'bona_dev' } })
    fireEvent.change(screen.getByLabelText(/department/i), { target: { value: 'Computer Science' } })
    fireEvent.change(screen.getByLabelText(/academic year/i), { target: { value: '3rd Year' } })
    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'bona@obu.edu.et' } })
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'StrongPass1' } })
    fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: 'StrongPass1' } })

    fireEvent.click(screen.getByRole('button', { name: /submit registration/i }))

    await waitFor(() => {
      expect(registerStudent).toHaveBeenCalledWith(
        expect.objectContaining({
          fullName: 'Bona Tadesse',
          studentId: 'OBU/2022/CS/010',
          username: 'bona_dev',
          email: 'bona@obu.edu.et',
        })
      )
    })
  })

  it('renders clean LoginPage with no hardcoded credentials or auto-fix button', () => {
    render(
      <MemoryRouter>
        <LoginPage darkMode={true} setDarkMode={vi.fn()} />
      </MemoryRouter>
    )
    expect(screen.queryByText(/auto-fix/i)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument()
  })

  it('calls loginWithEmail on valid LoginPage submit', async () => {
    loginWithEmail.mockResolvedValueOnce({
      claims: { role: 'student' },
      profile: { role: 'student', accountStatus: 'active' },
    })

    render(
      <MemoryRouter>
        <LoginPage darkMode={true} setDarkMode={vi.fn()} />
      </MemoryRouter>
    )

    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'bona@obu.edu.et' } })
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'StrongPass1' } })
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }))

    await waitFor(() => {
      expect(loginWithEmail).toHaveBeenCalledWith('bona@obu.edu.et', 'StrongPass1')
    })
  })

  it('calls requestPasswordReset on ForgotPasswordPage', async () => {
    requestPasswordReset.mockResolvedValueOnce()

    render(
      <MemoryRouter>
        <ForgotPasswordPage darkMode={true} setDarkMode={vi.fn()} />
      </MemoryRouter>
    )

    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'bona@obu.edu.et' } })
    fireEvent.click(screen.getByRole('button', { name: /send reset email/i }))

    await waitFor(() => {
      expect(requestPasswordReset).toHaveBeenCalledWith('bona@obu.edu.et')
    })
  })
})
