import {
  collection,
  doc,
  getCountFromServer,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore'
import { httpsCallable } from 'firebase/functions'
import { db, functions } from '../firebase/config.js'
import { ACCOUNT_STATUS } from '../config/constants.js'

export function subscribeToUserProfile(uid, onData, onError) {
  const ref = doc(db, 'users', uid)
  return onSnapshot(
    ref,
    (snap) => {
      onData(snap.exists() ? { id: snap.id, ...snap.data() } : null)
    },
    (err) => {
      if (onError) onError(err)
    }
  )
}

/**
 * Updates only safe self-editable profile fields allowed by Firestore Security Rules.
 */
export async function updateOwnProfile(uid, { fullName, bio }) {
  const ref = doc(db, 'users', uid)
  await updateDoc(ref, {
    fullName: String(fullName ?? '').trim().replace(/\s+/g, ' '),
    bio: String(bio ?? '').trim().slice(0, 300),
    updatedAt: serverTimestamp(),
  })
}

/**
 * Admin-only real-time listener for pending registration requests.
 */
export function subscribeToPendingUsers(onData, onError) {
  const q = query(
    collection(db, 'users'),
    where('accountStatus', '==', ACCOUNT_STATUS.PENDING),
    orderBy('createdAt', 'desc'),
    limit(50)
  )
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })))
    },
    (err) => {
      if (onError) onError(err)
    }
  )
}

/**
 * Admin-only real-time listener for all community users.
 */
export function subscribeToAllUsers(onData, onError) {
  const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(250))
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })))
    },
    (err) => {
      if (onError) onError(err)
    }
  )
}

/**
 * Admin-only read-only listener for preserved legacy hackathon students.
 */
export function subscribeToLegacyStudents(onData, onError) {
  const q = query(collection(db, 'students'), orderBy('registeredAt', 'desc'), limit(250))
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })))
    },
    (err) => {
      if (onError) onError(err)
    }
  )
}

/**
 * Admin-only callable to approve or reject a pending user registration.
 */
export async function reviewPendingRegistration({ targetUid, decision, reason = '' }) {
  const fn = httpsCallable(functions, 'reviewRegistration')
  const result = await fn({ targetUid, decision, reason })
  return result.data
}

/**
 * Admin-only callable to safely update user role or accountStatus.
 */
export async function updateUserRoleAndStatus({ targetUid, role = null, accountStatus = null, reason = '' }) {
  const fn = httpsCallable(functions, 'updateUserRoleAndStatus')
  const result = await fn({ targetUid, role, accountStatus, reason })
  return result.data
}

/**
 * Admin-only callable to update permitted academic/profile fields.
 */
export async function adminUpdateStudentProfile({ targetUid, fullName, department, academicYear, bio }) {
  const fn = httpsCallable(functions, 'adminUpdateStudentProfile')
  const result = await fn({ targetUid, fullName, department, academicYear, bio })
  return result.data
}

/**
 * Admin-only read-only count of preserved legacy hackathon registrations.
 */
export async function getLegacyStudentsCount() {
  const snap = await getCountFromServer(collection(db, 'students'))
  return snap.data().count
}
