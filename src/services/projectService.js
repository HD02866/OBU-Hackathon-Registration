import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore'
import { httpsCallable } from 'firebase/functions'
import { db, functions } from '../firebase/config.js'

export function subscribeToAdminProjects(onData, onError) {
  const q = query(collection(db, 'projects'), orderBy('createdAt', 'desc'), limit(100))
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

export function subscribeToMemberProjects(uid, onData, onError) {
  if (!uid) {
    onData([])
    return () => {}
  }
  const q = query(
    collection(db, 'projects'),
    where('memberUids', 'array-contains', uid),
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

export function subscribeToInvitedProjects(uid, onData, onError) {
  if (!uid) {
    onData([])
    return () => {}
  }
  const q = query(
    collection(db, 'projects'),
    where('invitedUids', 'array-contains', uid),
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

export function subscribeToGroupProjects(groupId, onData, onError) {
  if (!groupId) {
    onData([])
    return () => {}
  }
  const q = query(collection(db, 'projects'), where('groupId', '==', groupId), limit(50))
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

export async function manageProject(payload) {
  const fn = httpsCallable(functions, 'manageProject')
  const result = await fn(payload)
  return result.data
}
