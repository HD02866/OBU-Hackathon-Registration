import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore'
import { db } from '../firebase/config.js'

export function subscribeToAdminActivities(onData, onError) {
  const q = query(collection(db, 'activities'), orderBy('createdAt', 'desc'), limit(40))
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

export function subscribeToCommunityActivities(onData, onError) {
  const q = query(
    collection(db, 'activities'),
    where('scope', '==', 'community'),
    orderBy('createdAt', 'desc'),
    limit(25)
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

export function subscribeToGroupActivities(groupId, onData, onError) {
  if (!groupId) {
    onData([])
    return () => {}
  }
  const q = query(
    collection(db, 'activities'),
    where('groupId', '==', groupId),
    orderBy('createdAt', 'desc'),
    limit(25)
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
