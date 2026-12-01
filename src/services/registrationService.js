import { httpsCallable } from 'firebase/functions'
import { signInWithEmailAndPassword } from 'firebase/auth'
import { auth, functions, isFirebaseConfigured } from '../firebase/config.js'
import { validateRegistrationForm } from '../utils/validators.js'

const USE_EMULATORS = (import.meta.env?.VITE_USE_EMULATORS ?? 'false') === 'true'

/**
 * Registers a new community student account through the trusted Cloud Function.
 * Never queries Firestore directly for duplicate checking to avoid exposing PII.
 * Newly created accounts always start in `pending` status awaiting Admin approval.
 */
export async function registerStudent(formData) {
  if (!isFirebaseConfigured && !USE_EMULATORS) {
    throw new Error(
      'Firebase is not configured. Copy .env.example to .env.local and add your Firebase Web SDK settings.'
    )
  }

  const validation = validateRegistrationForm(formData)
  if (!validation.isValid) {
    const err = new Error('Please fix the highlighted validation errors.')
    err.fieldErrors = validation.errors
    throw err
  }

  const registerFn = httpsCallable(functions, 'registerStudentAccount')
  const response = await registerFn(validation.normalized)

  // Sign in automatically so the student can view their Pending Approval screen.
  try {
    await signInWithEmailAndPassword(
      auth,
      validation.normalized.email,
      validation.normalized.password
    )
  } catch {
    const signInErr = new Error(
      'Your account was created and is pending approval, but automatic sign-in failed. Please sign in on the Login page.'
    )
    signInErr.code = 'auth/post-register-signin-failed'
    throw signInErr
  }

  return response.data
}
