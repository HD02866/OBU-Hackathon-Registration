import { collection, doc, onSnapshot, query, where } from 'firebase/firestore'
import { httpsCallable } from 'firebase/functions'
import { db, functions } from '../firebase/config.js'

export function subscribeToAllLeaderProfiles(onData, onError) {
  return onSnapshot(
    collection(db, 'leaderProfiles'),
    (snapshot) => {
      onData(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })))
    },
    (err) => {
      if (onError) onError(err)
    }
  )
}

export function subscribeToAvailableLeaderProfiles(onData, onError) {
  const q = query(
    collection(db, 'leaderProfiles'),
    where('isAvailableForPreference', '==', true),
    where('status', '==', 'active')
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

export function subscribeToOwnLeaderProfile(uid, onData, onError) {
  return onSnapshot(
    doc(db, 'leaderProfiles', uid),
    (snap) => {
      onData(snap.exists() ? { id: snap.id, ...snap.data() } : null)
    },
    (err) => {
      if (onError) onError(err)
    }
  )
}

export async function upsertLeaderProfile(payload) {
  const fn = httpsCallable(functions, 'upsertLeaderProfile')
  const result = await fn(payload)
  return result.data
}
