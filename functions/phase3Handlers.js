import { FieldValue } from 'firebase-admin/firestore'
import { HttpsError } from 'firebase-functions/v2/https'
import { assertActiveAdmin } from './handlers.js'
import { assertActiveCaller } from './phase2Handlers.js'
import {
  buildParticipantSnapshot,
  commitBatchedSets,
  createActivityRecord,
  createSingleNotification,
  syncGroupConversation,
} from './phase3Helpers.js'
import {
  GROUP_TRACKS,
  QUESTION_STATUSES,
  validateAnnouncementInput,
  validateBroadcastNotificationInput,
  validateMessageInput,
  validateProjectInput,
  validateProjectTaskInput,
  validateQuestionInput,
  validateQuestionReplyInput,
  validateStudentOwnProfileUpdate,
} from './validators.js'

/**
 * Student updates permitted self-profile fields and keeps sanitized group snapshots synced.
 */
export async function handleUpdateOwnStudentProfile(request, { auth, db }) {
  const { callerUid } = await assertActiveCaller(request, { auth, db }, [
    'student',
    'leader',
    'admin',
  ])

  const allowEmulatorStorageUrl =
    process.env.FUNCTIONS_EMULATOR === 'true' ||
    Boolean(process.env.FIREBASE_STORAGE_EMULATOR_HOST)

  const { isValid, errors, normalized } = validateStudentOwnProfileUpdate(request.data, {
    expectedUid: callerUid,
    allowEmulatorStorageUrl,
  })
  if (!isValid) {
    throw new HttpsError('invalid-argument', 'Please fix the highlighted profile fields.', {
      errors,
    })
  }

  const userRef = db.collection('users').doc(callerUid)
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(userRef)
    if (!snap.exists) {
      throw new HttpsError('not-found', 'Account profile not found.')
    }
    const before = snap.data()
    const groupIds = Array.isArray(before.groupIds) ? before.groupIds : []
    const managedIds = Array.isArray(before.managedGroupIds) ? before.managedGroupIds : []
    const allGroupIds = [...new Set([...groupIds, ...managedIds])]

    const pubSnaps = await Promise.all(
      allGroupIds.map((gid) => tx.get(db.collection('publishedGroups').doc(gid)))
    )
    const memSnaps = await Promise.all(
      groupIds.map((gid) => tx.get(db.collection('groupMemberships').doc(`${gid}_${callerUid}`)))
    )
    const lpSnap =
      before.role === 'leader' ? await tx.get(db.collection('leaderProfiles').doc(callerUid)) : null

    const now = FieldValue.serverTimestamp()
    tx.update(userRef, {
      fullName: normalized.fullName,
      department: normalized.department,
      academicYear: normalized.academicYear,
      bio: normalized.bio,
      profilePhotoUrl: normalized.profilePhotoUrl,
      skills: normalized.skills,
      interests: normalized.interests,
      updatedAt: now,
    })

    for (const memSnap of memSnaps) {
      if (!memSnap.exists) continue
      tx.update(memSnap.ref, {
        memberName: normalized.fullName,
        memberDepartment: normalized.department,
        memberAcademicYear: normalized.academicYear,
        updatedAt: now,
      })
    }

    if (lpSnap?.exists) {
      tx.update(lpSnap.ref, {
        fullName: normalized.fullName,
        department: normalized.department,
        academicYear: normalized.academicYear,
        ...(normalized.profilePhotoUrl ? { photoUrl: normalized.profilePhotoUrl } : {}),
        updatedAt: now,
      })
    }

    for (const pubSnap of pubSnaps) {
      if (!pubSnap.exists) continue
      const pub = pubSnap.data()
      const patch = { updatedAt: now }
      if (pub.leader?.uid === callerUid) {
        patch.leader = {
          ...pub.leader,
          fullName: normalized.fullName,
          ...(normalized.profilePhotoUrl ? { photoUrl: normalized.profilePhotoUrl } : {}),
        }
      }
      if (Array.isArray(pub.members)) {
        patch.members = pub.members.map((m) =>
          m.uid === callerUid
            ? {
                ...m,
                fullName: normalized.fullName,
                department: normalized.department,
                academicYear: normalized.academicYear,
                photoUrl: normalized.profilePhotoUrl,
              }
            : m
        )
      }
      tx.update(pubSnap.ref, patch)
    }
  })

  return { uid: callerUid, ...normalized }
}

/**
 * Group Leader updates permitted descriptive info on their own active group.
 */
export async function handleLeaderUpdateGroupInfo(request, { auth, db }) {
  const { callerUid, callerData } = await assertActiveCaller(request, { auth, db }, ['leader'])

  const groupId = String(request.data?.groupId ?? '').trim()
  const description = String(request.data?.description ?? '').trim()
  const track = String(request.data?.track ?? '').trim()

  if (!groupId) {
    throw new HttpsError('invalid-argument', 'groupId is required.')
  }
  if (description.length < 10 || description.length > 600) {
    throw new HttpsError('invalid-argument', 'Description must be between 10 and 600 characters.')
  }
  if (!GROUP_TRACKS.includes(track)) {
    throw new HttpsError('invalid-argument', 'Select a valid track.')
  }

  const groupRef = db.collection('groups').doc(groupId)
  const pubRef = db.collection('publishedGroups').doc(groupId)
  const groupName = await db.runTransaction(async (tx) => {
    const [groupSnap, pubSnap] = await Promise.all([tx.get(groupRef), tx.get(pubRef)])
    if (!groupSnap.exists) {
      throw new HttpsError('not-found', 'Group not found.')
    }
    const group = groupSnap.data()
    if (group.leaderUid !== callerUid || group.status !== 'active') {
      throw new HttpsError('permission-denied', 'You can only manage your own active group.')
    }

    const now = FieldValue.serverTimestamp()
    tx.update(groupRef, { description, track, updatedAt: now })
    if (pubSnap.exists) {
      tx.update(pubRef, { description, track, updatedAt: now })
    }
    return group.name
  })

  await createActivityRecord(db, {
    type: 'group_update',
    scope: 'group',
    groupId,
    actorUid: callerUid,
    actorName: callerData.fullName,
    summary: `Updated details for group "${groupName}".`,
  })

  return { groupId, description, track }
}

/**
 * Admin (community or selected groups) and Group Leaders (their active group only)
 * create, update, publish, archive, or delete announcements.
 */
export async function handleManageAnnouncement(request, { auth, db }) {
  const { callerUid, callerData } = await assertActiveCaller(request, { auth, db }, [
    'admin',
    'leader',
  ])

  const action = String(request.data?.action ?? '').trim()
  const announcementId = String(request.data?.announcementId ?? '').trim()
  const publishImmediately = Boolean(request.data?.publishImmediately)

  if (!['create', 'update', 'publish', 'archive', 'delete'].includes(action)) {
    throw new HttpsError('invalid-argument', 'Invalid announcement action.')
  }
  if (action !== 'create' && !announcementId) {
    throw new HttpsError('invalid-argument', 'announcementId is required.')
  }

  let validated = null
  if (action === 'create' || action === 'update') {
    const res = validateAnnouncementInput(request.data)
    if (!res.isValid) {
      throw new HttpsError('invalid-argument', 'Please fix the announcement fields.', {
        errors: res.errors,
      })
    }
    validated = res.normalized
  }

  // Enforce Group Leader scope restriction
  if (callerData.role === 'leader') {
    const managedGroups = Array.isArray(callerData.managedGroupIds) ? callerData.managedGroupIds : []
    if (managedGroups.length === 0) {
      throw new HttpsError('failed-precondition', 'You must be assigned to an active group.')
    }
    if (validated) {
      if (validated.scope !== 'groups') {
        throw new HttpsError(
          'permission-denied',
          'Group Leaders cannot publish community-wide announcements.'
        )
      }
      const unauthorizedGroup = validated.targetGroupIds.find((gid) => !managedGroups.includes(gid))
      if (unauthorizedGroup) {
        throw new HttpsError(
          'permission-denied',
          'Group Leaders can only target their own assigned group.'
        )
      }
    }
  }

  const annRef =
    action === 'create'
      ? db.collection('announcements').doc()
      : db.collection('announcements').doc(announcementId)
  const effectiveId = annRef.id

  let shouldNotifyOnPublish = false
  let finalAnnouncement = null

  await db.runTransaction(async (tx) => {
    const existingSnap = action === 'create' ? null : await tx.get(annRef)
    if (action !== 'create' && !existingSnap.exists) {
      throw new HttpsError('not-found', 'Announcement not found.')
    }

    const existing = existingSnap?.data() ?? null
    if (existing && callerData.role === 'leader') {
      const managedGroups = Array.isArray(callerData.managedGroupIds) ? callerData.managedGroupIds : []
      const ownsAllTargets =
        existing.authorUid === callerUid &&
        existing.scope === 'groups' &&
        Array.isArray(existing.targetGroupIds) &&
        existing.targetGroupIds.every((gid) => managedGroups.includes(gid))
      if (!ownsAllTargets) {
        throw new HttpsError(
          'permission-denied',
          'You can only manage your own group announcements.'
        )
      }
    }

    // Validate target groups exist when scoping to groups
    if (validated?.scope === 'groups') {
      const grpSnaps = await Promise.all(
        validated.targetGroupIds.map((gid) => tx.get(db.collection('groups').doc(gid)))
      )
      for (const gSnap of grpSnaps) {
        if (!gSnap.exists || gSnap.data().status !== 'active') {
          throw new HttpsError('failed-precondition', 'All target groups must be active.')
        }
      }
    }

    const now = FieldValue.serverTimestamp()
    const auditRef = db.collection('auditLogs').doc()

    if (action === 'delete') {
      tx.delete(annRef)
      tx.set(auditRef, {
        actorId: callerUid,
        actorRole: callerData.role,
        action: 'ANNOUNCEMENT_DELETED',
        targetType: 'announcement',
        targetId: effectiveId,
        createdAt: now,
      })
      return
    }

    if (action === 'create') {
      const nextStatus = publishImmediately ? 'published' : 'draft'
      finalAnnouncement = {
        id: effectiveId,
        ...validated,
        status: nextStatus,
        isAutoGenerated: false,
        authorUid: callerUid,
        authorName: callerData.fullName,
        authorRole: callerData.role,
        publishedAt: nextStatus === 'published' ? now : null,
        createdAt: now,
        updatedAt: now,
      }
      tx.set(annRef, finalAnnouncement)
      shouldNotifyOnPublish = nextStatus === 'published'
    } else if (action === 'update') {
      finalAnnouncement = {
        ...existing,
        ...validated,
        updatedAt: now,
      }
      tx.update(annRef, {
        ...validated,
        updatedAt: now,
      })
    } else if (action === 'publish') {
      finalAnnouncement = {
        ...existing,
        status: 'published',
        publishedAt: existing.publishedAt || now,
        updatedAt: now,
      }
      tx.update(annRef, {
        status: 'published',
        publishedAt: existing.publishedAt || now,
        updatedAt: now,
      })
      shouldNotifyOnPublish = existing.status !== 'published'
    } else if (action === 'archive') {
      finalAnnouncement = {
        ...existing,
        status: 'archived',
        updatedAt: now,
      }
      tx.update(annRef, {
        status: 'archived',
        updatedAt: now,
      })
    }

    tx.set(auditRef, {
      actorId: callerUid,
      actorRole: callerData.role,
      action: `ANNOUNCEMENT_${action.toUpperCase()}D`,
      targetType: 'announcement',
      targetId: effectiveId,
      after: {
        title: finalAnnouncement.title,
        scope: finalAnnouncement.scope,
        status: finalAnnouncement.status,
      },
      createdAt: now,
    })
  })

  // Fan out notifications + community/group activity on first publication
  if (shouldNotifyOnPublish && finalAnnouncement) {
    const now = FieldValue.serverTimestamp()
    const activeUsersSnap = await db.collection('users').where('accountStatus', '==', 'active').get()
    const writes = []

    const targetGroupSet = new Set(finalAnnouncement.targetGroupIds || [])
    for (const uDoc of activeUsersSnap.docs) {
      const u = uDoc.data()
      if (u.uid === callerUid) continue
      const uGroups = [...(u.groupIds || []), ...(u.managedGroupIds || [])]
      const isRecipient =
        finalAnnouncement.scope === 'community' || uGroups.some((gid) => targetGroupSet.has(gid))
      if (!isRecipient) continue

      writes.push({
        ref: db.collection('notifications').doc(),
        data: {
          recipientUid: u.uid,
          type: finalAnnouncement.scope === 'community' ? 'announcement' : 'group_announcement',
          title: finalAnnouncement.title,
          body: finalAnnouncement.body.slice(0, 180),
          link: u.role === 'admin' ? '/admin/announcements' : u.role === 'leader' ? '/leader/updates' : '/student/updates',
          isRead: false,
          readAt: null,
          metadata: { announcementId: effectiveId, category: finalAnnouncement.category },
          createdAt: now,
        },
      })
    }

    if (finalAnnouncement.scope === 'community') {
      writes.push({
        ref: db.collection('activities').doc(),
        data: {
          type: 'announcement',
          scope: 'community',
          groupId: null,
          actorUid: callerUid,
          actorName: callerData.fullName,
          summary: `Published "${finalAnnouncement.title}" (${finalAnnouncement.category}).`,
          createdAt: now,
        },
      })
    } else {
      for (const gid of finalAnnouncement.targetGroupIds || []) {
        writes.push({
          ref: db.collection('activities').doc(),
          data: {
            type: 'announcement',
            scope: 'group',
            groupId: gid,
            actorUid: callerUid,
            actorName: callerData.fullName,
            summary: `Posted group update "${finalAnnouncement.title}".`,
            createdAt: now,
          },
        })
      }
    }

    await commitBatchedSets(db, writes)
  }

  return { id: effectiveId, status: finalAnnouncement?.status || 'deleted' }
}

/**
 * Returns sanitized active community member summaries for starting authorized conversations
 * without exposing email addresses, studentIds, or account notes.
 */
export async function handleGetCommunityDirectory(request, { auth, db }) {
  const { callerUid } = await assertActiveCaller(request, { auth, db })
  const activeSnap = await db.collection('users').where('accountStatus', '==', 'active').get()

  const members = activeSnap.docs
    .map((d) => d.data())
    .filter((u) => u.uid !== callerUid)
    .map((u) => ({
      uid: u.uid,
      fullName: u.fullName || '',
      username: u.username || '',
      role: u.role || 'student',
      department: u.department || '',
      academicYear: u.academicYear || '',
      photoUrl: u.profilePhotoUrl || '',
      groupIds: Array.isArray(u.groupIds) ? u.groupIds : [],
      managedGroupIds: Array.isArray(u.managedGroupIds) ? u.managedGroupIds : [],
    }))
    .sort((a, b) => a.fullName.localeCompare(b.fullName))

  return { members }
}

/**
 * Creates or returns an authorized private 1-on-1 or group conversation.
 */
export async function handleCreateOrGetConversation(request, { auth, db }) {
  const { callerUid, callerData } = await assertActiveCaller(request, { auth, db })

  const type = request.data?.type === 'group' ? 'group' : 'direct'

  if (type === 'group') {
    const groupId = String(request.data?.groupId ?? '').trim()
    if (!groupId) {
      throw new HttpsError('invalid-argument', 'groupId is required for group conversations.')
    }
    const groupSnap = await db.collection('groups').doc(groupId).get()
    if (!groupSnap.exists || groupSnap.data().status !== 'active') {
      throw new HttpsError('failed-precondition', 'Target group must exist and be active.')
    }

    const groupData = groupSnap.data()
    const isLeader = groupData.leaderUid === callerUid
    const memSnap = await db.collection('groupMemberships').doc(`${groupId}_${callerUid}`).get()
    const isActiveMember = memSnap.exists && memSnap.data().status === 'active'
    if (!isLeader && !isActiveMember) {
      throw new HttpsError(
        'permission-denied',
        'Only active group members and the assigned leader can access this group chat.'
      )
    }

    await syncGroupConversation({ db, groupId })
    const convSnap = await db.collection('conversations').doc(`group_${groupId}`).get()
    return { conversationId: convSnap.id, conversation: convSnap.data() }
  }

  const targetUid = String(request.data?.targetUid ?? '').trim()
  if (!targetUid || targetUid === callerUid) {
    throw new HttpsError('invalid-argument', 'Select another active user to message.')
  }

  const targetSnap = await db.collection('users').doc(targetUid).get()
  if (!targetSnap.exists || targetSnap.data().accountStatus !== 'active') {
    throw new HttpsError('failed-precondition', 'Recipient account is not active.')
  }

  const targetData = targetSnap.data()
  const sortedIds = [callerUid, targetUid].sort()
  const convId = `direct_${sortedIds[0]}_${sortedIds[1]}`
  const convRef = db.collection('conversations').doc(convId)

  let conversation
  await db.runTransaction(async (tx) => {
    const existingSnap = await tx.get(convRef)
    const now = FieldValue.serverTimestamp()
    const details = {
      [callerUid]: buildParticipantSnapshot(callerData),
      [targetUid]: buildParticipantSnapshot(targetData),
    }

    if (existingSnap.exists) {
      const existing = existingSnap.data()
      conversation = { ...existing, participantDetails: details }
      tx.update(convRef, { participantDetails: details, updatedAt: now })
      return
    }

    conversation = {
      id: convId,
      type: 'direct',
      groupId: null,
      title: `${callerData.fullName} & ${targetData.fullName}`,
      participantIds: sortedIds,
      participantDetails: details,
      unreadCounts: { [callerUid]: 0, [targetUid]: 0 },
      status: 'active',
      lastMessageText: '',
      lastMessageAt: now,
      lastSenderUid: null,
      createdAt: now,
      updatedAt: now,
    }
    tx.set(convRef, conversation)
  })

  return { conversationId: convId, conversation }
}

/**
 * Verifies conversation participation and active group membership (for group chats),
 * writes the message, updates unread counters, and notifies other participants.
 */
export async function handleSendChatMessage(request, { auth, db }) {
  const { callerUid, callerData } = await assertActiveCaller(request, { auth, db })

  const { isValid, errors, normalized } = validateMessageInput(request.data)
  if (!isValid) {
    throw new HttpsError('invalid-argument', 'Invalid message.', { errors })
  }

  const convRef = db.collection('conversations').doc(normalized.conversationId)
  const msgRef = db.collection('messages').doc()

  let notifyRecipients = []
  let convTitle = 'Conversation'
  let convType = 'direct'

  await db.runTransaction(async (tx) => {
    const convSnap = await tx.get(convRef)
    if (!convSnap.exists) {
      throw new HttpsError('not-found', 'Conversation not found.')
    }
    const conv = convSnap.data()
    if (conv.status === 'inactive') {
      throw new HttpsError('failed-precondition', 'This conversation is inactive.')
    }
    const participants = Array.isArray(conv.participantIds) ? conv.participantIds : []
    if (!participants.includes(callerUid)) {
      throw new HttpsError('permission-denied', 'You are not a participant in this conversation.')
    }

    if (conv.type === 'group' && conv.groupId) {
      const [groupSnap, memSnap] = await Promise.all([
        tx.get(db.collection('groups').doc(conv.groupId)),
        tx.get(db.collection('groupMemberships').doc(`${conv.groupId}_${callerUid}`)),
      ])
      const isLeader = groupSnap.exists && groupSnap.data().leaderUid === callerUid
      const isMember = memSnap.exists && memSnap.data().status === 'active'
      if (!groupSnap.exists || groupSnap.data().status !== 'active' || (!isLeader && !isMember)) {
        throw new HttpsError(
          'permission-denied',
          'You no longer have active membership in this group chat.'
        )
      }
    }

    const now = FieldValue.serverTimestamp()
    const nextUnreads = { ...(conv.unreadCounts || {}), [callerUid]: 0 }
    for (const uid of participants) {
      if (uid !== callerUid) {
        nextUnreads[uid] = Number(nextUnreads[uid] ?? 0) + 1
        notifyRecipients.push({
          uid,
          role: conv.participantDetails?.[uid]?.role || 'student',
        })
      }
    }

    convTitle = conv.title || 'Message'
    convType = conv.type || 'direct'

    tx.set(msgRef, {
      id: msgRef.id,
      conversationId: conv.id,
      participantIds: participants,
      senderUid: callerUid,
      senderName: callerData.fullName,
      senderUsername: callerData.username,
      senderRole: callerData.role,
      body: normalized.body,
      readBy: [callerUid],
      createdAt: now,
    })

    tx.update(convRef, {
      lastMessageText: normalized.body.slice(0, 140),
      lastMessageAt: now,
      lastSenderUid: callerUid,
      unreadCounts: nextUnreads,
      updatedAt: now,
    })
  })

  if (notifyRecipients.length > 0) {
    const now = FieldValue.serverTimestamp()
    await commitBatchedSets(
      db,
      notifyRecipients.map((r) => ({
        ref: db.collection('notifications').doc(),
        data: {
          recipientUid: r.uid,
          type: 'message',
          title:
            convType === 'group'
              ? `New message in ${convTitle}`
              : `New message from ${callerData.fullName}`,
          body: normalized.body.slice(0, 160),
          link:
            r.role === 'admin'
              ? '/admin/messages'
              : r.role === 'leader'
                ? '/leader/messages'
                : '/student/messages',
          isRead: false,
          readAt: null,
          metadata: { conversationId: normalized.conversationId },
          createdAt: now,
        },
      }))
    )
  }

  return { messageId: msgRef.id, conversationId: normalized.conversationId }
}

/**
 * Resets caller unread message counter on a conversation they participate in.
 */
export async function handleMarkConversationRead(request, { auth, db }) {
  const { callerUid } = await assertActiveCaller(request, { auth, db })
  const conversationId = String(request.data?.conversationId ?? '').trim()
  if (!conversationId) {
    throw new HttpsError('invalid-argument', 'conversationId is required.')
  }

  const convRef = db.collection('conversations').doc(conversationId)
  await db.runTransaction(async (tx) => {
    const convSnap = await tx.get(convRef)
    if (!convSnap.exists) {
      throw new HttpsError('not-found', 'Conversation not found.')
    }
    const conv = convSnap.data()
    if (!Array.isArray(conv.participantIds) || !conv.participantIds.includes(callerUid)) {
      throw new HttpsError('permission-denied', 'Access denied.')
    }
    tx.update(convRef, {
      [`unreadCounts.${callerUid}`]: 0,
      [`lastReadAt.${callerUid}`]: FieldValue.serverTimestamp(),
    })
  })

  return { conversationId }
}

/**
 * Active Student submits a question or suggestion; notifies active Admins.
 */
export async function handleSubmitQuestion(request, { auth, db }) {
  const { callerUid, callerData } = await assertActiveCaller(request, { auth, db }, ['student'])

  const { isValid, errors, normalized } = validateQuestionInput(request.data)
  if (!isValid) {
    throw new HttpsError('invalid-argument', 'Please fix your question fields.', { errors })
  }

  const qRef = db.collection('questions').doc()
  const now = FieldValue.serverTimestamp()
  await qRef.set({
    id: qRef.id,
    authorUid: callerUid,
    authorName: callerData.fullName,
    authorUsername: callerData.username,
    authorDepartment: callerData.department,
    title: normalized.title,
    category: normalized.category,
    description: normalized.description,
    status: 'Submitted',
    assignedLeaderUid: null,
    assignedLeaderName: null,
    replies: [],
    statusHistory: [
      {
        status: 'Submitted',
        actorUid: callerUid,
        actorName: callerData.fullName,
        at: Date.now(),
      },
    ],
    createdAt: now,
    updatedAt: now,
  })

  const adminsSnap = await db
    .collection('users')
    .where('role', '==', 'admin')
    .where('accountStatus', '==', 'active')
    .get()

  await commitBatchedSets(
    db,
    adminsSnap.docs.map((a) => ({
      ref: db.collection('notifications').doc(),
      data: {
        recipientUid: a.id,
        type: 'question',
        title: `New ${normalized.category}: ${normalized.title}`,
        body: `${callerData.fullName} submitted a support request.`,
        link: '/admin/questions',
        isRead: false,
        readAt: null,
        metadata: { questionId: qRef.id },
        createdAt: now,
      },
    }))
  )

  return { questionId: qRef.id }
}

/**
 * Admin or assigned Group Leader (or authoring Student for follow-up/reopen) replies to a question.
 */
export async function handleReplyQuestion(request, { auth, db }) {
  const { callerUid, callerData } = await assertActiveCaller(request, { auth, db })

  const { isValid, errors, normalized } = validateQuestionReplyInput(request.data)
  if (!isValid) {
    throw new HttpsError('invalid-argument', 'Invalid reply.', { errors })
  }

  const qRef = db.collection('questions').doc(normalized.questionId)
  let authorUid = null
  let assignedLeaderUid = null
  let questionTitle = ''

  await db.runTransaction(async (tx) => {
    const qSnap = await tx.get(qRef)
    if (!qSnap.exists) {
      throw new HttpsError('not-found', 'Question not found.')
    }
    const q = qSnap.data()
    const isAdminCaller = callerData.role === 'admin'
    const isAssignedLeader = callerData.role === 'leader' && q.assignedLeaderUid === callerUid
    const isStudentOwner = callerData.role === 'student' && q.authorUid === callerUid

    if (!isAdminCaller && !isAssignedLeader && !isStudentOwner) {
      throw new HttpsError('permission-denied', 'You are not authorized to reply to this request.')
    }

    authorUid = q.authorUid
    assignedLeaderUid = q.assignedLeaderUid
    questionTitle = q.title

    const existingReplies = Array.isArray(q.replies) ? q.replies : []
    const nextReply = {
      id: `rep_${Date.now()}_${callerUid.slice(0, 6)}`,
      authorUid: callerUid,
      authorName: callerData.fullName,
      authorRole: callerData.role,
      body: normalized.body,
      createdAtMs: Date.now(),
    }

    const nextStatus =
      (isAdminCaller || isAssignedLeader) && q.status === 'Submitted' ? 'In Progress' : q.status

    tx.update(qRef, {
      replies: [...existingReplies, nextReply],
      status: nextStatus,
      updatedAt: FieldValue.serverTimestamp(),
    })
  })

  if (callerUid !== authorUid && authorUid) {
    await createSingleNotification(db, {
      recipientUid: authorUid,
      type: 'question',
      title: `Reply to "${questionTitle}"`,
      body: `${callerData.fullName}: ${normalized.body.slice(0, 140)}`,
      link: '/student/questions',
      metadata: { questionId: normalized.questionId },
    })
  } else if (callerUid === authorUid && assignedLeaderUid) {
    await createSingleNotification(db, {
      recipientUid: assignedLeaderUid,
      type: 'question',
      title: `Student follow-up on "${questionTitle}"`,
      body: `${callerData.fullName}: ${normalized.body.slice(0, 140)}`,
      link: '/leader/questions',
      metadata: { questionId: normalized.questionId },
    })
  }

  return { questionId: normalized.questionId }
}

/**
 * Admin assigns/unassigns a question to an active Group Leader or updates status;
 * authoring Student can reopen a Resolved request.
 */
export async function handleManageQuestion(request, { auth, db }) {
  const { callerUid, callerData } = await assertActiveCaller(request, { auth, db })
  const action = String(request.data?.action ?? '').trim()
  const questionId = String(request.data?.questionId ?? '').trim()

  if (!['assign', 'status', 'reopen'].includes(action) || !questionId) {
    throw new HttpsError('invalid-argument', 'Valid action and questionId are required.')
  }

  const qRef = db.collection('questions').doc(questionId)
  let notifyUid = null
  let notifyTitle = ''
  let notifyBody = ''
  let notifyLink = '/student/questions'

  await db.runTransaction(async (tx) => {
    const qSnap = await tx.get(qRef)
    if (!qSnap.exists) {
      throw new HttpsError('not-found', 'Question not found.')
    }
    const q = qSnap.data()
    const now = FieldValue.serverTimestamp()
    const history = Array.isArray(q.statusHistory) ? q.statusHistory : []

    if (action === 'reopen') {
      if (q.authorUid !== callerUid || callerData.role !== 'student') {
        throw new HttpsError('permission-denied', 'Only the student owner can reopen this request.')
      }
      if (q.status !== 'Resolved') {
        throw new HttpsError('failed-precondition', 'Only Resolved requests can be reopened.')
      }
      tx.update(qRef, {
        status: 'Reopened',
        statusHistory: [
          ...history,
          { status: 'Reopened', actorUid: callerUid, actorName: callerData.fullName, at: Date.now() },
        ],
        updatedAt: now,
      })
      if (q.assignedLeaderUid) {
        notifyUid = q.assignedLeaderUid
        notifyTitle = `Request Reopened: ${q.title}`
        notifyBody = `${callerData.fullName} reopened this request.`
        notifyLink = '/leader/questions'
      }
      return
    }

    // Admin-only operations below
    if (callerData.role !== 'admin') {
      throw new HttpsError('permission-denied', 'Administrator privileges are required.')
    }

    if (action === 'assign') {
      const leaderUid = request.data?.leaderUid ? String(request.data.leaderUid).trim() : null
      let leaderName = null
      if (leaderUid) {
        const lSnap = await tx.get(db.collection('users').doc(leaderUid))
        if (!lSnap.exists || lSnap.data().role !== 'leader' || lSnap.data().accountStatus !== 'active') {
          throw new HttpsError('failed-precondition', 'Selected assignee must be an active Group Leader.')
        }
        leaderName = lSnap.data().fullName
      }
      const nextStatus = leaderUid && q.status === 'Submitted' ? 'In Progress' : q.status
      tx.update(qRef, {
        assignedLeaderUid: leaderUid,
        assignedLeaderName: leaderName,
        status: nextStatus,
        statusHistory:
          nextStatus !== q.status
            ? [
                ...history,
                { status: nextStatus, actorUid: callerUid, actorName: callerData.fullName, at: Date.now() },
              ]
            : history,
        updatedAt: now,
      })
      if (leaderUid) {
        notifyUid = leaderUid
        notifyTitle = `Assigned Question: ${q.title}`
        notifyBody = `An administrator assigned ${q.authorName}'s request to you.`
        notifyLink = '/leader/questions'
      }
      return
    }

    const nextStatus = String(request.data?.status ?? '').trim()
    if (!QUESTION_STATUSES.includes(nextStatus)) {
      throw new HttpsError('invalid-argument', 'Invalid question status.')
    }
    tx.update(qRef, {
      status: nextStatus,
      statusHistory: [
        ...history,
        { status: nextStatus, actorUid: callerUid, actorName: callerData.fullName, at: Date.now() },
      ],
      updatedAt: now,
    })
    notifyUid = q.authorUid
    notifyTitle = `Request "${q.title}" marked ${nextStatus}`
    notifyBody = `An administrator updated your request status to ${nextStatus}.`
    notifyLink = '/student/questions'
  })

  if (notifyUid) {
    await createSingleNotification(db, {
      recipientUid: notifyUid,
      type: 'question',
      title: notifyTitle,
      body: notifyBody,
      link: notifyLink,
      metadata: { questionId },
    })
  }

  return { questionId, action }
}

/**
 * Admin sends an in-app community or group notification broadcast and logs audit event.
 */
export async function handleSendNotificationBroadcast(request, { auth, db }) {
  const { callerUid } = await assertActiveAdmin(request, { auth, db })

  const { isValid, errors, normalized } = validateBroadcastNotificationInput(request.data)
  if (!isValid) {
    throw new HttpsError('invalid-argument', 'Please fix notification broadcast fields.', {
      errors,
    })
  }

  const usersSnap = await db.collection('users').where('accountStatus', '==', 'active').get()
  const now = FieldValue.serverTimestamp()
  const writes = []

  for (const uDoc of usersSnap.docs) {
    const u = uDoc.data()
    if (u.uid === callerUid) continue
    if (normalized.targetGroupId) {
      const uGroups = [...(u.groupIds || []), ...(u.managedGroupIds || [])]
      if (!uGroups.includes(normalized.targetGroupId)) continue
    }
    writes.push({
      ref: db.collection('notifications').doc(),
      data: {
        recipientUid: u.uid,
        type: normalized.targetGroupId ? 'group_announcement' : 'announcement',
        title: normalized.title,
        body: normalized.body,
        link: normalized.link || '/student/updates',
        isRead: false,
        readAt: null,
        metadata: normalized.targetGroupId ? { groupId: normalized.targetGroupId } : {},
        createdAt: now,
      },
    })
  }

  writes.push({
    ref: db.collection('auditLogs').doc(),
    data: {
      actorId: callerUid,
      actorRole: 'admin',
      action: 'NOTIFICATION_BROADCAST_SENT',
      targetType: 'notifications',
      targetId: normalized.targetGroupId || 'community',
      metadata: { title: normalized.title, recipientCount: writes.length },
      createdAt: now,
    },
  })

  await commitBatchedSets(db, writes)
  return { sentCount: Math.max(0, writes.length - 1) }
}

/**
 * Marks one or all notifications for the signed-in active user as read.
 */
export async function handleMarkNotificationsRead(request, { auth, db }) {
  const { callerUid } = await assertActiveCaller(request, { auth, db })
  const notificationId = request.data?.notificationId
    ? String(request.data.notificationId).trim()
    : null
  const markAll = Boolean(request.data?.markAll)
  const now = FieldValue.serverTimestamp()

  if (notificationId) {
    const nRef = db.collection('notifications').doc(notificationId)
    await db.runTransaction(async (tx) => {
      const nSnap = await tx.get(nRef)
      if (!nSnap.exists) throw new HttpsError('not-found', 'Notification not found.')
      if (nSnap.data().recipientUid !== callerUid) {
        throw new HttpsError('permission-denied', 'Cannot modify another user’s notification.')
      }
      tx.update(nRef, { isRead: true, readAt: now })
    })
    return { updated: 1 }
  }

  if (markAll) {
    const unreadSnap = await db
      .collection('notifications')
      .where('recipientUid', '==', callerUid)
      .where('isRead', '==', false)
      .get()
    if (unreadSnap.empty) return { updated: 0 }
    await commitBatchedSets(
      db,
      unreadSnap.docs.map((d) => ({
        ref: d.ref,
        data: { isRead: true, readAt: now },
        options: { merge: true },
      }))
    )
    return { updated: unreadSnap.size }
  }

  throw new HttpsError('invalid-argument', 'Specify notificationId or markAll: true.')
}

/**
 * Manages lightweight Phase 3 projects, member invitations, and task assignments
 * with Project Invitation & Task Assignment notifications + Activity tracking.
 */
export async function handleManageProject(request, { auth, db }) {
  const { callerUid, callerData } = await assertActiveCaller(request, { auth, db })
  const action = String(request.data?.action ?? '').trim()

  if (!['create', 'invite', 'respond_invite', 'add_task', 'update_task'].includes(action)) {
    throw new HttpsError('invalid-argument', 'Invalid project action.')
  }

  if (action === 'create') {
    const { isValid, errors, normalized } = validateProjectInput(request.data)
    if (!isValid) {
      throw new HttpsError('invalid-argument', 'Please fix project fields.', { errors })
    }

    if (normalized.groupId) {
      const gSnap = await db.collection('groups').doc(normalized.groupId).get()
      if (!gSnap.exists || gSnap.data().status !== 'active') {
        throw new HttpsError('failed-precondition', 'Target group must be active.')
      }
      const isAllowed =
        callerData.role === 'admin' ||
        gSnap.data().leaderUid === callerUid ||
        (Array.isArray(callerData.groupIds) && callerData.groupIds.includes(normalized.groupId))
      if (!isAllowed) {
        throw new HttpsError('permission-denied', 'You cannot create a project for another group.')
      }
    }

    const pRef = db.collection('projects').doc()
    const now = FieldValue.serverTimestamp()
    await pRef.set({
      id: pRef.id,
      title: normalized.title,
      description: normalized.description,
      track: normalized.track,
      groupId: normalized.groupId,
      status: 'active',
      ownerUid: callerUid,
      ownerName: callerData.fullName,
      memberUids: [callerUid],
      memberDetails: {
        [callerUid]: buildParticipantSnapshot(callerData),
      },
      invitedUids: [],
      tasks: [],
      createdAt: now,
      updatedAt: now,
    })

    await createActivityRecord(db, {
      type: 'project',
      scope: normalized.groupId ? 'group' : 'community',
      groupId: normalized.groupId,
      actorUid: callerUid,
      actorName: callerData.fullName,
      summary: `Started project "${normalized.title}".`,
    })

    return { projectId: pRef.id }
  }

  const projectId = String(request.data?.projectId ?? '').trim()
  if (!projectId) {
    throw new HttpsError('invalid-argument', 'projectId is required.')
  }

  const pRef = db.collection('projects').doc(projectId)
  let notifyPayload = null
  let activityPayload = null

  await db.runTransaction(async (tx) => {
    const pSnap = await tx.get(pRef)
    if (!pSnap.exists) {
      throw new HttpsError('not-found', 'Project not found.')
    }
    const p = pSnap.data()
    const memberUids = Array.isArray(p.memberUids) ? p.memberUids : []
    const invitedUids = Array.isArray(p.invitedUids) ? p.invitedUids : []
    const now = FieldValue.serverTimestamp()

    if (action === 'invite') {
      const isAdminCaller = callerData.role === 'admin'
      const isProjectOwner = p.ownerUid === callerUid
      let isAuthorizedGroupLeader = false

      if (
        !isAdminCaller &&
        !isProjectOwner &&
        callerData.role === 'leader' &&
        p.groupId &&
        Array.isArray(callerData.managedGroupIds) &&
        callerData.managedGroupIds.includes(p.groupId)
      ) {
        const gSnap = await tx.get(db.collection('groups').doc(p.groupId))
        if (gSnap.exists && gSnap.data().status === 'active' && gSnap.data().leaderUid === callerUid) {
          isAuthorizedGroupLeader = true
        }
      }

      if (!isAdminCaller && !isProjectOwner && !isAuthorizedGroupLeader) {
        throw new HttpsError(
          'permission-denied',
          'Only project owners, the assigned Group Leader, or administrators can invite members.'
        )
      }
      const targetUid = String(request.data?.targetUid ?? '').trim()
      if (!targetUid) throw new HttpsError('invalid-argument', 'targetUid is required.')
      const tSnap = await tx.get(db.collection('users').doc(targetUid))
      if (!tSnap.exists || tSnap.data().accountStatus !== 'active') {
        throw new HttpsError('failed-precondition', 'Invited user must be active.')
      }
      if (memberUids.includes(targetUid) || invitedUids.includes(targetUid)) {
        throw new HttpsError('already-exists', 'User is already a member or invited.')
      }
      tx.update(pRef, {
        invitedUids: [...invitedUids, targetUid],
        updatedAt: now,
      })
      notifyPayload = {
        recipientUid: targetUid,
        type: 'project_invite',
        title: `Project Invitation: ${p.title}`,
        body: `${callerData.fullName} invited you to collaborate on "${p.title}".`,
        link: tSnap.data().role === 'leader' ? '/leader/projects' : '/student/projects',
        metadata: { projectId },
      }
      return
    }

    if (action === 'respond_invite') {
      const accept = Boolean(request.data?.accept)
      if (!invitedUids.includes(callerUid)) {
        throw new HttpsError('permission-denied', 'No pending invitation found for your account.')
      }
      const nextInvited = invitedUids.filter((id) => id !== callerUid)
      const nextMembers = accept ? [...new Set([...memberUids, callerUid])] : memberUids
      const nextDetails = { ...(p.memberDetails || {}) }
      if (accept) {
        nextDetails[callerUid] = buildParticipantSnapshot(callerData)
      }
      tx.update(pRef, {
        invitedUids: nextInvited,
        memberUids: nextMembers,
        memberDetails: nextDetails,
        updatedAt: now,
      })
      activityPayload = accept
        ? {
            type: 'project',
            scope: p.groupId ? 'group' : 'community',
            groupId: p.groupId || null,
            actorUid: callerUid,
            actorName: callerData.fullName,
            summary: `Joined project "${p.title}".`,
          }
        : null
      return
    }

    if (action === 'add_task') {
      if (!memberUids.includes(callerUid) && callerData.role !== 'admin') {
        throw new HttpsError('permission-denied', 'Only project members can add tasks.')
      }
      const res = validateProjectTaskInput(request.data)
      if (!res.isValid) {
        throw new HttpsError('invalid-argument', 'Please fix task fields.', { errors: res.errors })
      }
      const { title, assigneeUid, dueDate } = res.normalized
      if (!memberUids.includes(assigneeUid)) {
        throw new HttpsError('failed-precondition', 'Assignee must be a project member.')
      }
      const assigneeSnap = await tx.get(db.collection('users').doc(assigneeUid))
      const assigneeName = assigneeSnap.exists ? assigneeSnap.data().fullName : 'Member'

      const nextTask = {
        id: `task_${Date.now()}`,
        title,
        assigneeUid,
        assigneeName,
        dueDate: dueDate || null,
        status: 'todo',
        updatedAtMs: Date.now(),
      }
      const existingTasks = Array.isArray(p.tasks) ? p.tasks : []
      tx.update(pRef, {
        tasks: [...existingTasks, nextTask],
        updatedAt: now,
      })
      if (assigneeUid !== callerUid) {
        notifyPayload = {
          recipientUid: assigneeUid,
          type: 'task_assignment',
          title: `Task Assigned: ${title}`,
          body: `Assigned in project "${p.title}"${dueDate ? ` (Due: ${dueDate})` : ''}.`,
          link: '/student/projects',
          metadata: { projectId },
        }
      }
      return
    }

    // update_task
    const taskId = String(request.data?.taskId ?? '').trim()
    const nextStatus = String(request.data?.status ?? '').trim()
    if (!['todo', 'in_progress', 'done'].includes(nextStatus)) {
      throw new HttpsError('invalid-argument', 'Invalid task status.')
    }
    if (!memberUids.includes(callerUid) && callerData.role !== 'admin') {
      throw new HttpsError('permission-denied', 'Only project members can update tasks.')
    }
    const existingTasks = Array.isArray(p.tasks) ? p.tasks : []
    const found = existingTasks.find((t) => t.id === taskId)
    if (!found) {
      throw new HttpsError('not-found', 'Task not found.')
    }
    tx.update(pRef, {
      tasks: existingTasks.map((t) =>
        t.id === taskId ? { ...t, status: nextStatus, updatedAtMs: Date.now() } : t
      ),
      updatedAt: now,
    })
    if (nextStatus === 'done') {
      activityPayload = {
        type: 'task',
        scope: p.groupId ? 'group' : 'community',
        groupId: p.groupId || null,
        actorUid: callerUid,
        actorName: callerData.fullName,
        summary: `Completed task "${found.title}" in "${p.title}".`,
      }
    }
  })

  if (notifyPayload) {
    await createSingleNotification(db, notifyPayload)
  }
  if (activityPayload) {
    await createActivityRecord(db, activityPayload)
  }

  return { projectId, action }
}
