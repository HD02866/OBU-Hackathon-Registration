import { collection, doc, onSnapshot, orderBy, query } from 'firebase/firestore'
import { httpsCallable } from 'firebase/functions'
import { db, functions } from '../firebase/config.js'

export function subscribeToPreferenceConfig(onData, onError) {
  return onSnapshot(
    doc(db, 'preferenceConfig', 'current'),
    (snap) => {
      onData(snap.exists() ? { id: snap.id, ...snap.data() } : null)
    },
    (err) => {
      if (onError) onError(err)
    }
  )
}

export function subscribeToOwnPreference(uid, onData, onError) {
  return onSnapshot(
    doc(db, 'leaderPreferences', uid),
    (snap) => {
      onData(snap.exists() ? { id: snap.id, ...snap.data() } : null)
    },
    (err) => {
      if (onError) onError(err)
    }
  )
}

export function subscribeToAllPreferences(onData, onError) {
  const q = query(collection(db, 'leaderPreferences'), orderBy('updatedAt', 'desc'))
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

export function subscribeToAssignmentDrafts(onData, onError) {
  return onSnapshot(
    collection(db, 'assignmentDrafts'),
    (snapshot) => {
      onData(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })))
    },
    (err) => {
      if (onError) onError(err)
    }
  )
}

export async function updatePreferenceConfig(payload) {
  const fn = httpsCallable(functions, 'updatePreferenceConfig')
  const result = await fn(payload)
  return result.data
}

export async function submitLeaderPreferences(payload) {
  const fn = httpsCallable(functions, 'submitLeaderPreferences')
  const result = await fn(payload)
  return result.data
}

export async function saveAssignmentDrafts(drafts) {
  const fn = httpsCallable(functions, 'saveAssignmentDrafts')
  const result = await fn({ drafts })
  return result.data
}

export async function publishGroupAssignments() {
  const fn = httpsCallable(functions, 'publishGroupAssignments')
  const result = await fn({})
  return result.data
}
