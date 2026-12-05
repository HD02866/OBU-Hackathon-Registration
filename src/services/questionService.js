import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore'
import { httpsCallable } from 'firebase/functions'
import { db, functions } from '../firebase/config.js'

export function subscribeToAdminQuestions(onData, onError) {
  const q = query(collection(db, 'questions'), orderBy('createdAt', 'desc'), limit(100))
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

export function subscribeToStudentQuestions(uid, onData, onError) {
  if (!uid) {
    onData([])
    return () => {}
  }
  const q = query(
    collection(db, 'questions'),
    where('authorUid', '==', uid),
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

export function subscribeToLeaderQuestions(uid, onData, onError) {
  if (!uid) {
    onData([])
    return () => {}
  }
  const q = query(
    collection(db, 'questions'),
    where('assignedLeaderUid', '==', uid),
    orderBy('updatedAt', 'desc'),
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

export async function submitQuestion(payload) {
  const fn = httpsCallable(functions, 'submitQuestion')
  const result = await fn(payload)
  return result.data
}

export async function replyQuestion(payload) {
  const fn = httpsCallable(functions, 'replyQuestion')
  const result = await fn(payload)
  return result.data
}

export async function manageQuestion(payload) {
  const fn = httpsCallable(functions, 'manageQuestion')
  const result = await fn(payload)
  return result.data
}
