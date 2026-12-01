import { getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'

export function getAdminServices(options = {}) {
  const app = getApps().length > 0 ? getApps()[0] : initializeApp(options)
  return {
    app,
    auth: getAuth(app),
    db: getFirestore(app),
  }
}
