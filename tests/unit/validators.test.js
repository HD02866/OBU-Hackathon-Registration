import { describe, expect, it } from 'vitest'
import {
  isStrongPassword,
  isValidEmail,
  validateLoginForm,
  validateRegistrationForm,
} from '../../src/utils/validators.js'
import { validateRegistrationInput } from '../../functions/validators.js'

const validInput = {
  fullName: '  Abebe   Bikila  ',
  studentId: ' obu/2023/cs/042 ',
  department: 'Computer Science',
  academicYear: '3rd Year',
  email: '  Abebe.Bikila@OBU.edu.et ',
  username: ' Abebe_Dev01 ',
  password: 'StrongPass123',
  confirmPassword: 'StrongPass123',
}

describe('Registration & Auth Validators', () => {
  it('accepts valid registration data and normalizes fields', () => {
    const res = validateRegistrationForm(validInput)
    expect(res.isValid).toBe(true)
    expect(res.errors).toEqual({})
    expect(res.normalized.fullName).toBe('Abebe Bikila')
    expect(res.normalized.studentId).toBe('OBU/2023/CS/042')
    expect(res.normalized.email).toBe('abebe.bikila@obu.edu.et')
    expect(res.normalized.username).toBe('abebe_dev01')
  })

  it('rejects missing fields, invalid email, weak password, and mismatch', () => {
    const res = validateRegistrationForm({
      fullName: 'A',
      studentId: '12',
      department: 'Unknown',
      academicYear: '9th Year',
      email: 'not-an-email',
      username: '1bad',
      password: 'weak',
      confirmPassword: 'different',
    })
    expect(res.isValid).toBe(false)
    expect(res.errors.fullName).toBeTruthy()
    expect(res.errors.studentId).toBeTruthy()
    expect(res.errors.department).toBeTruthy()
    expect(res.errors.academicYear).toBeTruthy()
    expect(res.errors.email).toBeTruthy()
    expect(res.errors.username).toBeTruthy()
    expect(res.errors.password).toBeTruthy()
    expect(res.errors.confirmPassword).toBeTruthy()
  })

  it('validates backend parity and encodes studentId keys safely', () => {
    const serverRes = validateRegistrationInput(validInput)
    expect(serverRes.isValid).toBe(true)
    expect(serverRes.normalized.studentIdKey).not.toContain('/')
  })

  it('validates password strength and login form', () => {
    expect(isStrongPassword('Pass1234')).toBe(true)
    expect(isStrongPassword('password123')).toBe(false)
    expect(isStrongPassword('PASSWORD123')).toBe(false)
    expect(isStrongPassword('Password')).toBe(false)
    expect(isValidEmail('user@obu.edu.et')).toBe(true)
    expect(isValidEmail('bad-email')).toBe(false)

    const login = validateLoginForm({ email: ' USER@OBU.EDU.ET ', password: 'secret' })
    expect(login.isValid).toBe(true)
    expect(login.normalized.email).toBe('user@obu.edu.et')
  })
})
