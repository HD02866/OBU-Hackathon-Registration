import {
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  onIdTokenChanged,
} from 'firebase/auth'
import { doc, getDoc } from 'firebase/firestore'
import { auth, db, isFirebaseConfigured } from '../firebase/config.js'
import { normalizeEmail } from '../utils/validators.js'

const USE_EMULATORS = (import.meta.env?.VITE_USE_EMULATORS ?? 'false') === 'true'

function assertConfigured() {
  if (!isFirebaseConfigured && !USE_EMULATORS) {
    throw new Error(
      'Firebase is not configured. Copy .env.example to .env.local and add your Firebase Web SDK settings.'
    )
  }
}

/**
 * Signs in an existing user with email and password, refreshes their ID token
 * to pick up authoritative Custom Claims, and verifies a matching Firestore profile.
 */
export async function loginWithEmail(email, password) {
  assertConfigured()
  const normalizedEmail = normalizeEmail(email)
  const credential = await signInWithEmailAndPassword(auth, normalizedEmail, password)
  const user = credential.user

  const tokenResult = await user.getIdTokenResult(true)
  const profileSnap = await getDoc(doc(db, 'users', user.uid))

  if (!profileSnap.exists()) {
    await signOut(auth)
    throw new Error('Your account profile is missing. Please contact an administrator.')
  }

  return {
    user,
    claims: tokenResult.claims,
    profile: { id: profileSnap.id, ...profileSnap.data() },
  }
}

export async function logoutUser() {
  await signOut(auth)
}

export async function requestPasswordReset(email) {
  assertConfigured()
  await sendPasswordResetEmail(auth, normalizeEmail(email))
}

export async function refreshCurrentToken() {
  if (!auth.currentUser) return null
  const result = await auth.currentUser.getIdTokenResult(true)
  return result.claims
}

export function subscribeToAuthToken(callback) {
  return onIdTokenChanged(auth, callback)
}

export function mapAuthError(err) {
  const code = err?.code || ''
  const map = {
    'auth/user-not-found': 'Invalid email or password.',
    'auth/wrong-password': 'Invalid email or password.',
    'auth/invalid-credential': 'Invalid email or password.',
    'auth/invalid-email': 'Please enter a valid email address.',
    'auth/user-disabled': 'This authentication account has been disabled.',
    'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
    'auth/network-request-failed': 'Network error. Please check your internet connection.',
    'auth/weak-password': 'Password does not meet minimum security requirements.',
    'functions/already-exists': err?.message || 'An account with these details already exists.',
    'functions/invalid-argument': err?.message || 'Please check your input and try again.',
    'functions/permission-denied': 'You do not have permission to perform this action.',
    'functions/unauthenticated': 'Please sign in to continue.',
    'functions/unavailable': 'Service temporarily unavailable. Please try again.',
  }
  return map[code] || err?.message || 'Authentication failed. Please try again.'
}
