import { initializeApp, getApps } from 'firebase/app'
import { getAuth, connectAuthEmulator } from 'firebase/auth'
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore'
import { getFunctions, connectFunctionsEmulator } from 'firebase/functions'
import { getStorage, connectStorageEmulator } from 'firebase/storage'

const env = import.meta.env ?? {}

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || '',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: env.VITE_FIREBASE_APP_ID || '',
}

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
)

const useEmulators = env.VITE_USE_EMULATORS === 'true'

// Safe initialization so unit tests or unconfigured builds do not crash at module import time.
const safeConfig = isFirebaseConfigured
  ? firebaseConfig
  : {
      apiKey: 'demo-unconfigured-key',
      authDomain: 'obu-hackathon-competition.firebaseapp.com',
      projectId: env.VITE_FIREBASE_PROJECT_ID || 'obu-hackathon-competition',
      storageBucket: 'obu-hackathon-competition.firebasestorage.app',
      messagingSenderId: '000000000000',
      appId: '1:000000000000:web:0000000000000000',
    }

const app = getApps().length > 0 ? getApps()[0] : initializeApp(safeConfig)

export const auth = getAuth(app)
export const db = getFirestore(app)
export const functions = getFunctions(app)
export const storage = getStorage(app)

let emulatorsConnected = false
if (useEmulators && !emulatorsConnected && typeof window !== 'undefined') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
  connectFunctionsEmulator(functions, '127.0.0.1', 5001)
  connectStorageEmulator(storage, '127.0.0.1', 9199)
  emulatorsConnected = true
}

export default app
