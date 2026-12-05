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
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage'
import { db, functions, storage } from '../firebase/config.js'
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
 * Active user callable to update permitted profile fields and sync sanitized snapshots.
 */
export async function updateOwnStudentProfile(payload) {
  const fn = httpsCallable(functions, 'updateOwnStudentProfile')
  const result = await fn(payload)
  return result.data
}

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

/**
 * Uploads a user's profile avatar to Firebase Storage (users/{uid}/profile/{file})
 * enforcing client-side type and <=2MB size guards matching Storage Security Rules.
 */
export async function uploadOwnProfilePhoto(uid, file) {
  if (!uid || !file) throw new Error('Select an image file to upload.')
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error('Only JPEG, PNG, or WebP images are allowed.')
  }
  if (file.size > 2 * 1024 * 1024) {
    throw new Error('Profile photo must be 2 MB or smaller.')
  }
  const safeName = `${Date.now()}_${String(file.name || 'avatar.png').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60)}`
  const storageRef = ref(storage, `users/${uid}/profile/${safeName}`)
  await uploadBytes(storageRef, file, { contentType: file.type })
  return getDownloadURL(storageRef)
}

/**
 * Admin-only read-only count of preserved legacy hackathon registrations.
 */
export async function getLegacyStudentsCount() {
  const snap = await getCountFromServer(collection(db, 'students'))
  return snap.data().count
}
