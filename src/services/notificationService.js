import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore'
import { httpsCallable } from 'firebase/functions'
import { db, functions } from '../firebase/config.js'

export function subscribeToOwnNotifications(uid, onData, onError) {
  if (!uid) {
    onData([])
    return () => {}
  }
  const q = query(
    collection(db, 'notifications'),
    where('recipientUid', '==', uid),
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

export async function markNotificationsRead(payload) {
  const fn = httpsCallable(functions, 'markNotificationsRead')
  const result = await fn(payload)
  return result.data
}

export async function sendNotificationBroadcast(payload) {
  const fn = httpsCallable(functions, 'sendNotificationBroadcast')
  const result = await fn(payload)
  return result.data
}
