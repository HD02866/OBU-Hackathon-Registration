import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore'
import { httpsCallable } from 'firebase/functions'
import { db, functions } from '../firebase/config.js'

export function subscribeToUserConversations(uid, onData, onError) {
  if (!uid) {
    onData([])
    return () => {}
  }
  const q = query(
    collection(db, 'conversations'),
    where('participantIds', 'array-contains', uid),
    orderBy('lastMessageAt', 'desc'),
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

export function subscribeToConversationMessages(conversationId, uid, onData, onError) {
  if (!conversationId || !uid) {
    onData([])
    return () => {}
  }
  const q = query(
    collection(db, 'messages'),
    where('conversationId', '==', conversationId),
    where('participantIds', 'array-contains', uid),
    orderBy('createdAt', 'asc'),
    limit(100)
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

export async function getCommunityDirectory() {
  const fn = httpsCallable(functions, 'getCommunityDirectory')
  const result = await fn({})
  return result.data?.members || []
}

export async function createOrGetConversation(payload) {
  const fn = httpsCallable(functions, 'createOrGetConversation')
  const result = await fn(payload)
  return result.data
}

export async function sendChatMessage(payload) {
  const fn = httpsCallable(functions, 'sendChatMessage')
  const result = await fn(payload)
  return result.data
}

export async function markConversationRead(conversationId) {
  const fn = httpsCallable(functions, 'markConversationRead')
  const result = await fn({ conversationId })
  return result.data
}
