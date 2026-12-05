import { collection, onSnapshot, orderBy, query, where } from 'firebase/firestore'
import { httpsCallable } from 'firebase/functions'
import { db, functions } from '../firebase/config.js'

export function subscribeToAdminGroups(onData, onError) {
  const q = query(collection(db, 'groups'), orderBy('createdAt', 'desc'))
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

export function subscribeToLeaderGroups(leaderUid, onData, onError) {
  const q = query(collection(db, 'groups'), where('leaderUid', '==', leaderUid))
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

export function subscribeToGroupMemberships(groupId, onData, onError) {
  const q = query(
    collection(db, 'groupMemberships'),
    where('groupId', '==', groupId),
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

export function subscribeToAllActiveMemberships(onData, onError) {
  const q = query(collection(db, 'groupMemberships'), where('status', '==', 'active'))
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

export function subscribeToPublishedGroups(onData, onError) {
  return onSnapshot(
    collection(db, 'publishedGroups'),
    (snapshot) => {
      const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))
      list.sort((a, b) => (a.name || '').localeCompare(b.name || ''))
      onData(list)
    },
    (err) => {
      if (onError) onError(err)
    }
  )
}

export async function manageGroup(payload) {
  const fn = httpsCallable(functions, 'manageGroup')
  const result = await fn(payload)
  return result.data
}

export async function manageGroupMembership(payload) {
  const fn = httpsCallable(functions, 'manageGroupMembership')
  const result = await fn(payload)
  return result.data
}

export async function leaderUpdateGroupInfo(payload) {
  const fn = httpsCallable(functions, 'leaderUpdateGroupInfo')
  const result = await fn(payload)
  return result.data
}
