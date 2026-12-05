import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore'
import { httpsCallable } from 'firebase/functions'
import { db, functions } from '../firebase/config.js'

export function subscribeToAdminAnnouncements(onData, onError) {
  const q = query(collection(db, 'announcements'), orderBy('createdAt', 'desc'), limit(100))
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

export function subscribeToCommunityAnnouncements(onData, onError) {
  const q = query(
    collection(db, 'announcements'),
    where('status', '==', 'published'),
    where('scope', '==', 'community'),
    orderBy('publishedAt', 'desc'),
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

export function subscribeToGroupAnnouncements(groupIds, onData, onError) {
  const cleanIds = Array.isArray(groupIds) ? groupIds.filter(Boolean).slice(0, 10) : []
  if (cleanIds.length === 0) {
    onData([])
    return () => {}
  }
  const q = query(
    collection(db, 'announcements'),
    where('status', '==', 'published'),
    where('targetGroupIds', 'array-contains-any', cleanIds),
    orderBy('publishedAt', 'desc'),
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

export function subscribeToLeaderOwnAnnouncements(leaderUid, managedGroupIds, onData, onError) {
  const cleanIds = Array.isArray(managedGroupIds) ? managedGroupIds.filter(Boolean).slice(0, 10) : []
  if (!leaderUid || cleanIds.length === 0) {
    onData([])
    return () => {}
  }
  const q = query(
    collection(db, 'announcements'),
    where('authorUid', '==', leaderUid),
    where('scope', '==', 'groups'),
    where('targetGroupIds', 'array-contains-any', cleanIds),
    limit(50)
  )
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))
      list.sort((a, b) => (b.updatedAt?.seconds ?? 0) - (a.updatedAt?.seconds ?? 0))
      onData(list)
    },
    (err) => {
      if (onError) onError(err)
    }
  )
}

export async function manageAnnouncement(payload) {
  const fn = httpsCallable(functions, 'manageAnnouncement')
  const result = await fn(payload)
  return result.data
}
