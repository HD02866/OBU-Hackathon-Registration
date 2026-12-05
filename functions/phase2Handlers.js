import { FieldValue, Timestamp } from 'firebase-admin/firestore'
import { HttpsError } from 'firebase-functions/v2/https'
import { assertActiveAdmin } from './handlers.js'
import { processPostPublishPhase3Updates, syncGroupConversation } from './phase3Helpers.js'
import {
  validateAdminStudentUpdate,
  validateGroupInput,
  validateLeaderProfileInput,
  validatePreferenceSubmissionInput,
} from './validators.js'

/**
 * Verifies an active authenticated user (optionally restricted to specific roles)
 * using Custom Claims, Firebase Auth disabled/revocation state, and live Firestore profile.
 */
export async function assertActiveCaller(request, { auth, db }, allowedRoles = null) {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Authentication is required.')
  }

  const callerUid = request.auth.uid
  if (request.auth.token?.accountStatus !== 'active') {
    throw new HttpsError('permission-denied', 'An active account is required.')
  }
  if (allowedRoles && !allowedRoles.includes(request.auth.token?.role)) {
    throw new HttpsError('permission-denied', 'Insufficient role permissions.')
  }

  const [callerRecord, callerSnap] = await Promise.all([
    auth.getUser(callerUid),
    db.collection('users').doc(callerUid).get(),
  ])

  if (callerRecord.disabled) {
    throw new HttpsError('permission-denied', 'Authentication account is disabled.')
  }

  if (callerRecord.tokensValidAfterTime) {
    const validAfterSeconds = Math.floor(Date.parse(callerRecord.tokensValidAfterTime) / 1000)
    const tokenAuthTime = Number(request.auth.token?.auth_time ?? 0)
    if (tokenAuthTime < validAfterSeconds) {
      throw new HttpsError('unauthenticated', 'Session has been revoked. Please sign in again.')
    }
  }

  if (!callerSnap.exists) {
    throw new HttpsError('permission-denied', 'Account profile not found.')
  }

  const callerData = callerSnap.data()
  if (callerData.accountStatus !== 'active') {
    throw new HttpsError('permission-denied', 'Account is not active.')
  }
  if (allowedRoles && !allowedRoles.includes(callerData.role)) {
    throw new HttpsError('permission-denied', 'Insufficient role permissions.')
  }

  return { callerUid, callerData }
}

function toSanitizedLeaderSnapshot(leaderUser, leaderProfile) {
  if (!leaderUser) return null
  return {
    uid: leaderUser.uid,
    fullName: leaderUser.fullName || '',
    username: leaderUser.username || '',
    photoUrl: leaderProfile?.photoUrl || leaderUser.profilePhotoUrl || '',
    introduction: leaderProfile?.introduction || '',
    skills: Array.isArray(leaderProfile?.skills) ? leaderProfile.skills : [],
    experience: leaderProfile?.experience || '',
    groupDescription: leaderProfile?.groupDescription || '',
  }
}

function toSanitizedMemberSnapshot(userDoc) {
  return {
    uid: userDoc.uid,
    fullName: userDoc.fullName || '',
    username: userDoc.username || '',
    department: userDoc.department || '',
    academicYear: userDoc.academicYear || '',
    photoUrl: userDoc.profilePhotoUrl || '',
  }
}

/**
 * Admin updates permitted student academic/profile fields (never email/studentId/username/role/status).
 */
export async function handleAdminUpdateStudentProfile(request, { auth, db }) {
  const { callerUid } = await assertActiveAdmin(request, { auth, db })

  const targetUid = String(request.data?.targetUid ?? '').trim()
  if (!targetUid) {
    throw new HttpsError('invalid-argument', 'targetUid is required.')
  }

  const { isValid, errors, normalized } = validateAdminStudentUpdate(request.data)
  if (!isValid) {
    throw new HttpsError('invalid-argument', 'Please fix the highlighted profile fields.', {
      errors,
    })
  }

  const targetRef = db.collection('users').doc(targetUid)
  const auditRef = db.collection('auditLogs').doc()

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(targetRef)
    if (!snap.exists) {
      throw new HttpsError('not-found', 'Student profile not found.')
    }

    const before = snap.data()
    const groupIds = Array.isArray(before.groupIds) ? before.groupIds : []
    const pubSnaps = await Promise.all(
      groupIds.map((gid) => tx.get(db.collection('publishedGroups').doc(gid)))
    )

    const now = FieldValue.serverTimestamp()
    tx.update(targetRef, {
      fullName: normalized.fullName,
      department: normalized.department,
      academicYear: normalized.academicYear,
      bio: normalized.bio,
      updatedAt: now,
    })

    // Keep sanitized publishedGroups member snapshot up to date without exposing PII
    for (const pubSnap of pubSnaps) {
      if (!pubSnap.exists) continue
      const pubData = pubSnap.data()
      const updatedMembers = (pubData.members || []).map((m) =>
        m.uid === targetUid
          ? {
              ...m,
              fullName: normalized.fullName,
              department: normalized.department,
              academicYear: normalized.academicYear,
            }
          : m
      )
      tx.update(pubSnap.ref, { members: updatedMembers, updatedAt: now })
    }

    tx.set(auditRef, {
      actorId: callerUid,
      actorRole: 'admin',
      action: 'STUDENT_PROFILE_UPDATED_BY_ADMIN',
      targetType: 'user',
      targetId: targetUid,
      before: {
        fullName: before.fullName,
        department: before.department,
        academicYear: before.academicYear,
      },
      after: {
        fullName: normalized.fullName,
        department: normalized.department,
        academicYear: normalized.academicYear,
      },
      createdAt: now,
    })
  })

  return { uid: targetUid, ...normalized }
}

/**
 * Admin creates or updates a Group Leader's public/preference profile.
 */
export async function handleUpsertLeaderProfile(request, { auth, db }) {
  const { callerUid } = await assertActiveAdmin(request, { auth, db })

  const targetUid = String(request.data?.targetUid ?? '').trim()
  if (!targetUid) {
    throw new HttpsError('invalid-argument', 'targetUid is required.')
  }

  const { isValid, errors, normalized } = validateLeaderProfileInput(request.data)
  if (!isValid) {
    throw new HttpsError('invalid-argument', 'Please fix the highlighted leader profile errors.', {
      errors,
    })
  }

  const userRef = db.collection('users').doc(targetUid)
  const profileRef = db.collection('leaderProfiles').doc(targetUid)
  const configRef = db.collection('preferenceConfig').doc('current')
  const auditRef = db.collection('auditLogs').doc()

  await db.runTransaction(async (tx) => {
    const [userSnap, leaderSnap, configSnap] = await Promise.all([
      tx.get(userRef),
      tx.get(profileRef),
      tx.get(configRef),
    ])

    if (!userSnap.exists) {
      throw new HttpsError('not-found', 'User account not found.')
    }

    const userData = userSnap.data()
    if (userData.role !== 'leader' || userData.accountStatus !== 'active') {
      throw new HttpsError(
        'failed-precondition',
        'Target user must be an active Group Leader before editing a leader profile.'
      )
    }

    const existingLeader = leaderSnap.exists ? leaderSnap.data() : null
    const assignedGroupId = existingLeader?.assignedGroupId ?? null
    const assignedPubSnap = assignedGroupId
      ? await tx.get(db.collection('publishedGroups').doc(assignedGroupId))
      : null

    const now = FieldValue.serverTimestamp()
    const nextProfile = {
      uid: targetUid,
      fullName: userData.fullName,
      username: userData.username,
      department: userData.department,
      academicYear: userData.academicYear,
      introduction: normalized.introduction,
      skills: normalized.skills,
      experience: normalized.experience,
      photoUrl: normalized.photoUrl,
      groupDescription: normalized.groupDescription,
      capacity: normalized.capacity,
      isAvailableForPreference: normalized.isAvailableForPreference,
      assignedGroupId,
      status: 'active',
      updatedBy: callerUid,
      updatedAt: now,
      createdAt: existingLeader?.createdAt ?? now,
    }

    tx.set(profileRef, nextProfile)

    // Keep preferenceConfig.publishedLeaderIds in sync if config exists
    const configData = configSnap.exists ? configSnap.data() : { publishedLeaderIds: [] }
    const currentPublished = Array.isArray(configData.publishedLeaderIds)
      ? configData.publishedLeaderIds
      : []
    const nextPublished = normalized.isAvailableForPreference
      ? [...new Set([...currentPublished, targetUid])]
      : currentPublished.filter((id) => id !== targetUid)

    tx.set(
      configRef,
      {
        isOpen: Boolean(configData.isOpen),
        deadline: configData.deadline ?? null,
        assignmentsPublished: Boolean(configData.assignmentsPublished),
        publishedLeaderIds: nextPublished,
        updatedBy: callerUid,
        updatedAt: now,
      },
      { merge: true }
    )

    if (assignedPubSnap && assignedPubSnap.exists) {
      tx.update(assignedPubSnap.ref, {
        leader: toSanitizedLeaderSnapshot(userData, nextProfile),
        updatedAt: now,
      })
    }

    tx.set(auditRef, {
      actorId: callerUid,
      actorRole: 'admin',
      action: 'LEADER_PROFILE_UPDATED',
      targetType: 'leaderProfile',
      targetId: targetUid,
      after: {
        capacity: normalized.capacity,
        isAvailableForPreference: normalized.isAvailableForPreference,
      },
      createdAt: now,
    })
  })

  return { uid: targetUid, ...normalized }
}

/**
 * Admin creates, updates, deactivates, or reactivates a group with 1-leader enforcement.
 */
export async function handleManageGroup(request, { auth, db }) {
  const { callerUid } = await assertActiveAdmin(request, { auth, db })

  const action = String(request.data?.action ?? '').trim()
  const groupId = String(request.data?.groupId ?? '').trim()

  if (!['create', 'update', 'deactivate', 'reactivate'].includes(action)) {
    throw new HttpsError('invalid-argument', 'Invalid group action.')
  }
  if (action !== 'create' && !groupId) {
    throw new HttpsError('invalid-argument', 'groupId is required.')
  }

  let validatedGroup = null
  if (action === 'create' || action === 'update') {
    const res = validateGroupInput(request.data)
    if (!res.isValid) {
      throw new HttpsError('invalid-argument', 'Please fix the highlighted group fields.', {
        errors: res.errors,
      })
    }
    validatedGroup = res.normalized
  }

  const targetGroupRef =
    action === 'create' ? db.collection('groups').doc() : db.collection('groups').doc(groupId)
  const effectiveGroupId = targetGroupRef.id
  const auditRef = db.collection('auditLogs').doc()

  const result = await db.runTransaction(async (tx) => {
    const existingGroupSnap = action === 'create' ? null : await tx.get(targetGroupRef)
    if (action !== 'create' && !existingGroupSnap.exists) {
      throw new HttpsError('not-found', 'Group not found.')
    }

    const existingGroup = existingGroupSnap?.data() ?? null
    const desiredLeaderUid =
      action === 'create' || action === 'update'
        ? validatedGroup.leaderUid
        : existingGroup.leaderUid

    // Read current/new leader records before writes
    const prevLeaderUid = existingGroup?.leaderUid ?? null
    const leaderUserSnap = desiredLeaderUid
      ? await tx.get(db.collection('users').doc(desiredLeaderUid))
      : null
    const leaderProfileSnap = desiredLeaderUid
      ? await tx.get(db.collection('leaderProfiles').doc(desiredLeaderUid))
      : null
    const prevLeaderUserSnap =
      prevLeaderUid && prevLeaderUid !== desiredLeaderUid
        ? await tx.get(db.collection('users').doc(prevLeaderUid))
        : null
    const prevLeaderProfileSnap =
      prevLeaderUid && prevLeaderUid !== desiredLeaderUid
        ? await tx.get(db.collection('leaderProfiles').doc(prevLeaderUid))
        : null

    let leaderUser = null
    let leaderProfile = null

    if (desiredLeaderUid && action !== 'deactivate') {
      if (!leaderUserSnap.exists) {
        throw new HttpsError('not-found', 'Assigned leader user not found.')
      }
      leaderUser = leaderUserSnap.data()
      if (leaderUser.role !== 'leader' || leaderUser.accountStatus !== 'active') {
        throw new HttpsError(
          'failed-precondition',
          'Assigned leader must be an active user with the Group Leader role.'
        )
      }
      leaderProfile = leaderProfileSnap.exists ? leaderProfileSnap.data() : null
      const currentlyManaged = Array.isArray(leaderUser.managedGroupIds)
        ? leaderUser.managedGroupIds
        : []
      const otherGroup = currentlyManaged.find((gid) => gid !== effectiveGroupId)
      if (otherGroup) {
        throw new HttpsError(
          'failed-precondition',
          'This Group Leader is already assigned to another active group.'
        )
      }
    }

    const nextStatus =
      action === 'deactivate'
        ? 'inactive'
        : action === 'reactivate' || action === 'create'
          ? 'active'
          : existingGroup.status
    const nextIsPublished =
      action === 'create' || action === 'deactivate'
        ? false
        : Boolean(existingGroup.isPublished)

    // Execute ALL transaction reads BEFORE any transaction writes (C-01 & C-03).
    let activeMembershipsSnap = null
    let memberSnaps = []
    if ((nextIsPublished && nextStatus === 'active') || action === 'deactivate') {
      activeMembershipsSnap = await tx.get(
        db
          .collection('groupMemberships')
          .where('groupId', '==', effectiveGroupId)
          .where('status', '==', 'active')
      )
      memberSnaps = await Promise.all(
        activeMembershipsSnap.docs.map((m) => tx.get(db.collection('users').doc(m.data().userId)))
      )
    }

    const now = FieldValue.serverTimestamp()
    let nextGroupData

    if (action === 'create') {
      nextGroupData = {
        id: effectiveGroupId,
        name: validatedGroup.name,
        description: validatedGroup.description,
        track: validatedGroup.track,
        capacity: validatedGroup.capacity,
        leaderUid: desiredLeaderUid || null,
        memberCount: 0,
        status: 'active',
        isPublished: false,
        createdBy: callerUid,
        createdAt: now,
        updatedAt: now,
      }
      tx.set(targetGroupRef, nextGroupData)
    } else if (action === 'update') {
      nextGroupData = {
        ...existingGroup,
        name: validatedGroup.name,
        description: validatedGroup.description,
        track: validatedGroup.track,
        capacity: validatedGroup.capacity,
        leaderUid: desiredLeaderUid || null,
        updatedAt: now,
      }
      tx.update(targetGroupRef, {
        name: nextGroupData.name,
        description: nextGroupData.description,
        track: nextGroupData.track,
        capacity: nextGroupData.capacity,
        leaderUid: nextGroupData.leaderUid,
        updatedAt: now,
      })
    } else if (action === 'deactivate') {
      nextGroupData = {
        ...existingGroup,
        status: 'inactive',
        isPublished: false,
        memberCount: 0,
        updatedAt: now,
      }
      tx.update(targetGroupRef, {
        status: 'inactive',
        isPublished: false,
        memberCount: 0,
        updatedAt: now,
      })
    } else {
      nextGroupData = {
        ...existingGroup,
        status: 'active',
        updatedAt: now,
      }
      tx.update(targetGroupRef, {
        status: 'active',
        updatedAt: now,
      })
    }

    // Update previous leader if replaced or group deactivated
    if (action === 'deactivate' && prevLeaderUid) {
      if (leaderUserSnap?.exists) {
        tx.update(leaderUserSnap.ref, {
          managedGroupIds: FieldValue.arrayRemove(effectiveGroupId),
          updatedAt: now,
        })
      }
      if (leaderProfileSnap?.exists) {
        tx.update(leaderProfileSnap.ref, { assignedGroupId: null, updatedAt: now })
      }
    } else if (prevLeaderUid && prevLeaderUid !== desiredLeaderUid) {
      if (prevLeaderUserSnap?.exists) {
        tx.update(prevLeaderUserSnap.ref, {
          managedGroupIds: FieldValue.arrayRemove(effectiveGroupId),
          updatedAt: now,
        })
      }
      if (prevLeaderProfileSnap?.exists) {
        tx.update(prevLeaderProfileSnap.ref, { assignedGroupId: null, updatedAt: now })
      }
    }

    // Attach new/current leader on active groups
    if (desiredLeaderUid && nextGroupData.status === 'active') {
      tx.update(leaderUserSnap.ref, {
        managedGroupIds: [effectiveGroupId],
        updatedAt: now,
      })
      if (leaderProfileSnap.exists) {
        tx.update(leaderProfileSnap.ref, {
          assignedGroupId: effectiveGroupId,
          updatedAt: now,
        })
      }
    }

    // On deactivation, reconcile active memberships & student groupIds while preserving history
    if (action === 'deactivate' && activeMembershipsSnap && !activeMembershipsSnap.empty) {
      const memberSnapByUid = new Map(memberSnaps.map((s) => [s.id, s]))
      for (const memDoc of activeMembershipsSnap.docs) {
        const memData = memDoc.data()
        const memberUid = memData.userId
        tx.set(
          memDoc.ref,
          {
            groupId: effectiveGroupId,
            userId: memberUid,
            status: 'removed',
            transferredToGroupId: null,
            removedBy: callerUid,
            removedAt: now,
            removalReason: 'Group deactivated by administrator',
            updatedAt: now,
          },
          { merge: true }
        )

        const studentSnap = memberSnapByUid.get(memberUid)
        if (studentSnap?.exists) {
          const prevGroupIds = Array.isArray(studentSnap.data().groupIds)
            ? studentSnap.data().groupIds
            : []
          tx.update(studentSnap.ref, {
            groupIds: prevGroupIds.filter((gid) => gid !== effectiveGroupId),
            updatedAt: now,
          })
        }

        tx.set(db.collection('membershipHistory').doc(), {
          action: 'remove',
          studentUid: memberUid,
          sourceGroupId: effectiveGroupId,
          targetGroupId: null,
          allowCapacityOverride: false,
          reason: 'Group deactivated by administrator',
          actorId: callerUid,
          createdAt: now,
        })
      }
    }

    // Sync or remove publishedGroups snapshot
    const pubRef = db.collection('publishedGroups').doc(effectiveGroupId)
    if (nextGroupData.isPublished && nextGroupData.status === 'active') {
      const members = memberSnaps
        .filter((s) => s.exists && s.data().accountStatus === 'active')
        .map((s) => toSanitizedMemberSnapshot(s.data()))
        .sort((a, b) => a.fullName.localeCompare(b.fullName))

      tx.set(pubRef, {
        groupId: effectiveGroupId,
        name: nextGroupData.name,
        description: nextGroupData.description,
        track: nextGroupData.track,
        capacity: nextGroupData.capacity,
        memberCount: members.length,
        leader: toSanitizedLeaderSnapshot(leaderUser, leaderProfile),
        members,
        publishedAt: nextGroupData.publishedAt || now,
        updatedAt: now,
      })
    } else {
      tx.delete(pubRef)
    }

    tx.set(auditRef, {
      actorId: callerUid,
      actorRole: 'admin',
      action: `GROUP_${action.toUpperCase()}D`,
      targetType: 'group',
      targetId: effectiveGroupId,
      after: {
        name: nextGroupData.name,
        status: nextGroupData.status,
        leaderUid: nextGroupData.leaderUid,
        capacity: nextGroupData.capacity,
      },
      createdAt: now,
    })

    return { groupId: effectiveGroupId, status: nextGroupData.status }
  })

  await syncGroupConversation({ db, groupId: result.groupId }).catch(() => {})
  return result
}

/**
 * Admin assigns, transfers, or removes a student's group membership transactionally
 * while preserving historical membership records.
 */
export async function handleManageGroupMembership(request, { auth, db }) {
  const { callerUid } = await assertActiveAdmin(request, { auth, db })

  const action = String(request.data?.action ?? '').trim()
  const studentUid = String(request.data?.studentUid ?? '').trim()
  const targetGroupId = request.data?.targetGroupId ? String(request.data.targetGroupId).trim() : null
  const sourceGroupId = request.data?.sourceGroupId ? String(request.data.sourceGroupId).trim() : null
  const allowCapacityOverride = Boolean(request.data?.allowCapacityOverride)
  const reason = String(request.data?.reason ?? '').trim().slice(0, 300)

  if (!['assign', 'transfer', 'remove'].includes(action)) {
    throw new HttpsError('invalid-argument', 'action must be assign, transfer, or remove.')
  }
  if (!studentUid) {
    throw new HttpsError('invalid-argument', 'studentUid is required.')
  }
  if ((action === 'assign' || action === 'transfer') && !targetGroupId) {
    throw new HttpsError('invalid-argument', 'targetGroupId is required.')
  }
  if ((action === 'transfer' || action === 'remove') && !sourceGroupId) {
    throw new HttpsError('invalid-argument', 'sourceGroupId is required.')
  }
  if (action === 'transfer' && sourceGroupId === targetGroupId) {
    throw new HttpsError('invalid-argument', 'Source and target groups must be different.')
  }

  const studentRef = db.collection('users').doc(studentUid)

  await db.runTransaction(async (tx) => {
    const studentSnap = await tx.get(studentRef)
    if (!studentSnap.exists) {
      throw new HttpsError('not-found', 'Student profile not found.')
    }
    const studentData = studentSnap.data()
    if (studentData.accountStatus !== 'active' || studentData.role !== 'student') {
      throw new HttpsError(
        'failed-precondition',
        'Only active student accounts can hold student group memberships.'
      )
    }

    const sourceGroupRef = sourceGroupId ? db.collection('groups').doc(sourceGroupId) : null
    const targetGroupRef = targetGroupId ? db.collection('groups').doc(targetGroupId) : null
    const sourceMemRef = sourceGroupId
      ? db.collection('groupMemberships').doc(`${sourceGroupId}_${studentUid}`)
      : null
    const targetMemRef = targetGroupId
      ? db.collection('groupMemberships').doc(`${targetGroupId}_${studentUid}`)
      : null

    const [sourceGroupSnap, targetGroupSnap, sourceMemSnap, targetMemSnap, studentActiveMemsSnap] =
      await Promise.all([
        sourceGroupRef ? tx.get(sourceGroupRef) : Promise.resolve(null),
        targetGroupRef ? tx.get(targetGroupRef) : Promise.resolve(null),
        sourceMemRef ? tx.get(sourceMemRef) : Promise.resolve(null),
        targetMemRef ? tx.get(targetMemRef) : Promise.resolve(null),
        action === 'assign'
          ? tx.get(
              db
                .collection('groupMemberships')
                .where('userId', '==', studentUid)
                .where('status', '==', 'active')
            )
          : Promise.resolve(null),
      ])

    if (sourceGroupRef && (!sourceGroupSnap.exists)) {
      throw new HttpsError('not-found', 'Source group not found.')
    }
    if (targetGroupRef && (!targetGroupSnap.exists || targetGroupSnap.data().status !== 'active')) {
      throw new HttpsError('failed-precondition', 'Target group must exist and be active.')
    }

    if ((action === 'transfer' || action === 'remove') && (!sourceMemSnap.exists || sourceMemSnap.data().status !== 'active')) {
      throw new HttpsError('failed-precondition', 'Student is not an active member of the source group.')
    }
    if ((action === 'assign' || action === 'transfer') && targetMemSnap.exists && targetMemSnap.data().status === 'active') {
      throw new HttpsError('already-exists', 'Student is already an active member of the target group.')
    }
    if (action === 'assign' && studentActiveMemsSnap && !studentActiveMemsSnap.empty) {
      throw new HttpsError(
        'failed-precondition',
        'Student already belongs to an active group. Use Transfer to move them to another group.'
      )
    }

    const targetData = targetGroupSnap?.data()
    if (targetData && !allowCapacityOverride && (targetData.memberCount ?? 0) >= targetData.capacity) {
      throw new HttpsError(
        'failed-precondition',
        `Target group "${targetData.name}" has reached capacity (${targetData.capacity}). Enable capacity override to proceed.`
      )
    }

    const sourceData = sourceGroupSnap?.data()
    const sourcePubSnap = sourceData?.isPublished
      ? await tx.get(db.collection('publishedGroups').doc(sourceGroupId))
      : null
    const targetPubSnap = targetData?.isPublished
      ? await tx.get(db.collection('publishedGroups').doc(targetGroupId))
      : null

    const now = FieldValue.serverTimestamp()
    const currentGroupIds = Array.isArray(studentData.groupIds) ? studentData.groupIds : []
    let nextGroupIds = [...currentGroupIds]

    if (action === 'transfer' || action === 'remove') {
      tx.set(
        sourceMemRef,
        {
          groupId: sourceGroupId,
          userId: studentUid,
          status: action === 'transfer' ? 'transferred' : 'removed',
          transferredToGroupId: action === 'transfer' ? targetGroupId : null,
          removedBy: callerUid,
          removedAt: now,
          updatedAt: now,
        },
        { merge: true }
      )
      const nextSourceCount = Math.max(0, (sourceData.memberCount ?? 1) - 1)
      tx.update(sourceGroupRef, { memberCount: nextSourceCount, updatedAt: now })
      nextGroupIds = nextGroupIds.filter((id) => id !== sourceGroupId)

      if (sourcePubSnap && sourcePubSnap.exists) {
        const filteredMembers = (sourcePubSnap.data().members || []).filter(
          (m) => m.uid !== studentUid
        )
        tx.update(sourcePubSnap.ref, {
          members: filteredMembers,
          memberCount: filteredMembers.length,
          updatedAt: now,
        })
      }
    }

    if (action === 'assign' || action === 'transfer') {
      const existingTargetMem = targetMemSnap.exists ? targetMemSnap.data() : null
      tx.set(targetMemRef, {
        groupId: targetGroupId,
        userId: studentUid,
        memberName: studentData.fullName,
        memberUsername: studentData.username,
        memberDepartment: studentData.department,
        memberAcademicYear: studentData.academicYear,
        status: 'active',
        assignedBy: callerUid,
        assignedAt: now,
        transferredFromGroupId: action === 'transfer' ? sourceGroupId : null,
        historyCount: (existingTargetMem?.historyCount ?? 0) + 1,
        updatedAt: now,
      })

      const nextTargetCount = (targetData.memberCount ?? 0) + 1
      tx.update(targetGroupRef, { memberCount: nextTargetCount, updatedAt: now })
      nextGroupIds = [targetGroupId]

      if (targetPubSnap && targetPubSnap.exists) {
        const existingMembers = (targetPubSnap.data().members || []).filter(
          (m) => m.uid !== studentUid
        )
        const updatedMembers = [...existingMembers, toSanitizedMemberSnapshot(studentData)].sort(
          (a, b) => a.fullName.localeCompare(b.fullName)
        )
        tx.update(targetPubSnap.ref, {
          members: updatedMembers,
          memberCount: updatedMembers.length,
          updatedAt: now,
        })
      }
    }

    tx.update(studentRef, { groupIds: nextGroupIds, updatedAt: now })

    tx.set(db.collection('membershipHistory').doc(), {
      action,
      studentUid,
      sourceGroupId,
      targetGroupId,
      allowCapacityOverride,
      reason,
      actorId: callerUid,
      createdAt: now,
    })

    tx.set(db.collection('auditLogs').doc(), {
      actorId: callerUid,
      actorRole: 'admin',
      action: `MEMBERSHIP_${action.toUpperCase()}ED`,
      targetType: 'groupMembership',
      targetId: `${targetGroupId || sourceGroupId}_${studentUid}`,
      metadata: {
        studentUid,
        sourceGroupId,
        targetGroupId,
        allowCapacityOverride,
        reason,
      },
      createdAt: now,
    })
  })

  await Promise.all(
    [sourceGroupId, targetGroupId]
      .filter(Boolean)
      .map((gid) => syncGroupConversation({ db, groupId: gid }).catch(() => {}))
  )

  return { action, studentUid, sourceGroupId, targetGroupId }
}

/**
 * Admin publishes available leaders and sets the preference submission window/deadline.
 */
export async function handleUpdatePreferenceConfig(request, { auth, db }) {
  const { callerUid } = await assertActiveAdmin(request, { auth, db })

  const isOpen = Boolean(request.data?.isOpen)
  const deadlineIso = request.data?.deadlineIso ? String(request.data.deadlineIso).trim() : null
  const rawLeaderIds = Array.isArray(request.data?.publishedLeaderIds)
    ? request.data.publishedLeaderIds
    : []
  const publishedLeaderIds = [...new Set(rawLeaderIds.map((id) => String(id).trim()).filter(Boolean))]

  let deadlineTs = null
  if (deadlineIso) {
    const parsed = Date.parse(deadlineIso)
    if (Number.isNaN(parsed)) {
      throw new HttpsError('invalid-argument', 'Invalid deadline date/time.')
    }
    deadlineTs = Timestamp.fromMillis(parsed)
  }

  const configRef = db.collection('preferenceConfig').doc('current')
  const auditRef = db.collection('auditLogs').doc()

  await db.runTransaction(async (tx) => {
    const [configSnap, allLeadersSnap] = await Promise.all([
      tx.get(configRef),
      tx.get(db.collection('leaderProfiles')),
    ])

    const leaderUserSnaps = await Promise.all(
      publishedLeaderIds.map((uid) => tx.get(db.collection('users').doc(uid)))
    )

    for (let i = 0; i < publishedLeaderIds.length; i += 1) {
      const uid = publishedLeaderIds[i]
      const userSnap = leaderUserSnaps[i]
      if (!userSnap.exists || userSnap.data().role !== 'leader' || userSnap.data().accountStatus !== 'active') {
        throw new HttpsError(
          'failed-precondition',
          `Published leader ${uid} must be an active Group Leader.`
        )
      }
      const hasProfile = allLeadersSnap.docs.some((d) => d.id === uid)
      if (!hasProfile) {
        throw new HttpsError(
          'failed-precondition',
          `Create a leader profile for ${userSnap.data().fullName} before publishing.`
        )
      }
    }

    const now = FieldValue.serverTimestamp()
    const existingConfig = configSnap.exists ? configSnap.data() : {}

    tx.set(configRef, {
      isOpen,
      deadline: deadlineTs,
      publishedLeaderIds,
      assignmentsPublished: Boolean(existingConfig.assignmentsPublished),
      publishedAt: existingConfig.publishedAt ?? null,
      publishedBy: existingConfig.publishedBy ?? null,
      updatedBy: callerUid,
      updatedAt: now,
    })

    for (const lpDoc of allLeadersSnap.docs) {
      const shouldBeAvailable = publishedLeaderIds.includes(lpDoc.id)
      if (lpDoc.data().isAvailableForPreference !== shouldBeAvailable) {
        tx.update(lpDoc.ref, {
          isAvailableForPreference: shouldBeAvailable,
          updatedAt: now,
        })
      }
    }

    tx.set(auditRef, {
      actorId: callerUid,
      actorRole: 'admin',
      action: 'PREFERENCE_CONFIG_UPDATED',
      targetType: 'preferenceConfig',
      targetId: 'current',
      after: {
        isOpen,
        deadlineIso: deadlineIso || null,
        publishedLeaderCount: publishedLeaderIds.length,
      },
      createdAt: now,
    })
  })

  return { isOpen, deadlineIso, publishedLeaderIds }
}

/**
 * Active Student submits or edits up to 3 ranked leader preferences before deadline.
 */
export async function handleSubmitLeaderPreferences(request, { auth, db }) {
  const { callerUid, callerData } = await assertActiveCaller(request, { auth, db }, ['student'])

  const { isValid, errors, normalized } = validatePreferenceSubmissionInput(request.data)
  if (!isValid) {
    throw new HttpsError('invalid-argument', 'Please fix your leader preference selection.', {
      errors,
    })
  }

  const configRef = db.collection('preferenceConfig').doc('current')
  const prefRef = db.collection('leaderPreferences').doc(callerUid)
  const auditRef = db.collection('auditLogs').doc()

  await db.runTransaction(async (tx) => {
    const [configSnap, existingPrefSnap] = await Promise.all([
      tx.get(configRef),
      tx.get(prefRef),
    ])

    if (!configSnap.exists) {
      throw new HttpsError('failed-precondition', 'Leader preference selection is currently closed.')
    }

    const config = configSnap.data()
    if (config.assignmentsPublished === true) {
      throw new HttpsError(
        'failed-precondition',
        'Leader preference submissions are locked because group assignments have already been published.'
      )
    }
    if (!config.isOpen) {
      throw new HttpsError('failed-precondition', 'Leader preference selection is currently closed.')
    }
    if (config.deadline && Date.now() > config.deadline.toMillis()) {
      throw new HttpsError(
        'failed-precondition',
        'The leader preference submission deadline has passed.'
      )
    }

    const allowedLeaders = Array.isArray(config.publishedLeaderIds) ? config.publishedLeaderIds : []
    for (const leaderId of normalized.rankedLeaderIds) {
      if (!allowedLeaders.includes(leaderId)) {
        throw new HttpsError(
          'invalid-argument',
          'One or more selected leaders are not available for preference selection.'
        )
      }
    }

    const now = FieldValue.serverTimestamp()
    const existing = existingPrefSnap.exists ? existingPrefSnap.data() : null

    tx.set(prefRef, {
      uid: callerUid,
      studentName: callerData.fullName,
      department: callerData.department,
      academicYear: callerData.academicYear,
      rankedLeaderIds: normalized.rankedLeaderIds,
      notes: normalized.notes,
      submittedAt: existing?.submittedAt ?? now,
      updatedAt: now,
    })

    tx.set(auditRef, {
      actorId: callerUid,
      actorRole: 'student',
      action: existing ? 'LEADER_PREFERENCE_UPDATED' : 'LEADER_PREFERENCE_SUBMITTED',
      targetType: 'leaderPreference',
      targetId: callerUid,
      metadata: { choiceCount: normalized.rankedLeaderIds.length },
      createdAt: now,
    })
  })

  return { uid: callerUid, ...normalized }
}

/**
 * Admin saves draft assignments (preview workspace) before publishing.
 */
export async function handleSaveAssignmentDrafts(request, { auth, db }) {
  const { callerUid } = await assertActiveAdmin(request, { auth, db })

  const drafts = Array.isArray(request.data?.drafts) ? request.data.drafts : null
  if (!drafts) {
    throw new HttpsError('invalid-argument', 'drafts array is required.')
  }

  await db.runTransaction(async (tx) => {
    const [groupsSnap, prefsSnap] = await Promise.all([
      tx.get(db.collection('groups').where('status', '==', 'active')),
      tx.get(db.collection('leaderPreferences')),
    ])

    const groupMap = new Map(groupsSnap.docs.map((d) => [d.id, d.data()]))
    const prefMap = new Map(prefsSnap.docs.map((d) => [d.id, d.data()]))

    const studentIdsToCheck = [
      ...new Set(drafts.map((d) => String(d?.studentUid ?? '').trim()).filter(Boolean)),
    ]
    const studentSnaps = await Promise.all(
      studentIdsToCheck.map((uid) => tx.get(db.collection('users').doc(uid)))
    )
    const studentMap = new Map(studentSnaps.map((s) => [s.id, s.exists ? s.data() : null]))

    const now = FieldValue.serverTimestamp()

    for (const item of drafts) {
      const studentUid = String(item?.studentUid ?? '').trim()
      const groupId = item?.groupId ? String(item.groupId).trim() : null
      const isCapacityOverride = Boolean(item?.isCapacityOverride)

      if (!studentUid) continue
      const student = studentMap.get(studentUid)
      if (!student || student.role !== 'student' || student.accountStatus !== 'active') {
        throw new HttpsError(
          'failed-precondition',
          `Draft target ${studentUid} is not an active student.`
        )
      }

      const draftRef = db.collection('assignmentDrafts').doc(studentUid)
      if (!groupId) {
        tx.delete(draftRef)
        continue
      }

      const group = groupMap.get(groupId)
      if (!group) {
        throw new HttpsError('not-found', `Target group ${groupId} is not active.`)
      }

      const pref = prefMap.get(studentUid)
      const ranked = Array.isArray(pref?.rankedLeaderIds) ? pref.rankedLeaderIds : []
      const rankIdx = group.leaderUid ? ranked.indexOf(group.leaderUid) : -1

      tx.set(draftRef, {
        studentUid,
        groupId,
        leaderUid: group.leaderUid || null,
        preferenceRank: rankIdx >= 0 ? rankIdx + 1 : null,
        isCapacityOverride,
        updatedBy: callerUid,
        updatedAt: now,
      })
    }

    tx.set(db.collection('auditLogs').doc(), {
      actorId: callerUid,
      actorRole: 'admin',
      action: 'ASSIGNMENT_DRAFTS_SAVED',
      targetType: 'assignmentDrafts',
      targetId: 'batch',
      metadata: { count: drafts.length },
      createdAt: now,
    })
  })

  return { saved: drafts.length }
}

/**
 * Admin publishes final group assignments atomically from saved drafts (or provided assignments),
 * updating memberships, group counts, and sanitized publishedGroups snapshots.
 */
export async function handlePublishGroupAssignments(request, { auth, db }) {
  const { callerUid } = await assertActiveAdmin(request, { auth, db })

  const result = await db.runTransaction(async (tx) => {
    const [draftsSnap, groupsSnap, leaderProfilesSnap, activeMembershipsSnap, usersSnap] =
      await Promise.all([
        tx.get(db.collection('assignmentDrafts')),
        tx.get(db.collection('groups').where('status', '==', 'active')),
        tx.get(db.collection('leaderProfiles')),
        tx.get(db.collection('groupMemberships').where('status', '==', 'active')),
        tx.get(db.collection('users').where('accountStatus', '==', 'active')),
      ])

    if (draftsSnap.empty) {
      throw new HttpsError('failed-precondition', 'No draft assignments exist to publish.')
    }

    const groupMap = new Map(groupsSnap.docs.map((d) => [d.id, { id: d.id, ...d.data() }]))
    const leaderProfileMap = new Map(leaderProfilesSnap.docs.map((d) => [d.id, d.data()]))
    const userMap = new Map(usersSnap.docs.map((d) => [d.id, d.data()]))

    // Track current active group per student
    const currentGroupByStudent = new Map()
    for (const mDoc of activeMembershipsSnap.docs) {
      const m = mDoc.data()
      currentGroupByStudent.set(m.userId, m.groupId)
    }

    // Build proposed group rosters & check capacities
    const proposedByGroup = new Map()
    for (const [gid] of groupMap) {
      proposedByGroup.set(gid, new Set())
    }
    // Start with existing active memberships
    for (const [uid, gid] of currentGroupByStudent.entries()) {
      if (proposedByGroup.has(gid)) {
        proposedByGroup.get(gid).add(uid)
      }
    }

    const draftActions = []
    for (const dDoc of draftsSnap.docs) {
      const draft = dDoc.data()
      const student = userMap.get(draft.studentUid)
      const targetGroup = groupMap.get(draft.groupId)
      if (!student || student.role !== 'student' || student.accountStatus !== 'active') {
        throw new HttpsError(
          'failed-precondition',
          `Student ${draft.studentUid} is no longer an active student.`
        )
      }
      if (!targetGroup) {
        throw new HttpsError(
          'failed-precondition',
          `Group ${draft.groupId} is no longer active.`
        )
      }

      const prevGroupId = currentGroupByStudent.get(draft.studentUid) || null
      if (prevGroupId && prevGroupId !== draft.groupId && proposedByGroup.has(prevGroupId)) {
        proposedByGroup.get(prevGroupId).delete(draft.studentUid)
      }
      proposedByGroup.get(draft.groupId).add(draft.studentUid)
      draftActions.push({ ...draft, student, prevGroupId })
    }

    // Validate capacity unless explicitly marked with isCapacityOverride on an assignment in that group
    for (const [gid, memberSet] of proposedByGroup.entries()) {
      const grp = groupMap.get(gid)
      if (memberSet.size > grp.capacity) {
        const hasOverride = draftActions.some(
          (d) => d.groupId === gid && d.isCapacityOverride === true
        )
        if (!hasOverride) {
          throw new HttpsError(
            'failed-precondition',
            `Group "${grp.name}" exceeds capacity (${memberSet.size}/${grp.capacity}) without override.`
          )
        }
      }
    }

    const now = FieldValue.serverTimestamp()

    // Apply membership changes cleanly
    for (const draft of draftActions) {
      const { studentUid, groupId, prevGroupId, student, isCapacityOverride } = draft
      if (prevGroupId !== groupId) {
        if (prevGroupId) {
          tx.set(
            db.collection('groupMemberships').doc(`${prevGroupId}_${studentUid}`),
            {
              groupId: prevGroupId,
              userId: studentUid,
              status: 'transferred',
              transferredToGroupId: groupId,
              removedBy: callerUid,
              removedAt: now,
              updatedAt: now,
            },
            { merge: true }
          )
        }

        tx.set(
          db.collection('groupMemberships').doc(`${groupId}_${studentUid}`),
          {
            groupId,
            userId: studentUid,
            memberName: student.fullName,
            memberUsername: student.username,
            memberDepartment: student.department,
            memberAcademicYear: student.academicYear,
            status: 'active',
            assignedBy: callerUid,
            assignedAt: now,
            transferredFromGroupId: prevGroupId,
            updatedAt: now,
          },
          { merge: true }
        )

        tx.update(db.collection('users').doc(studentUid), {
          groupIds: [groupId],
          updatedAt: now,
        })

        tx.set(db.collection('membershipHistory').doc(), {
          action: prevGroupId ? 'transfer' : 'assign',
          studentUid,
          sourceGroupId: prevGroupId,
          targetGroupId: groupId,
          allowCapacityOverride: Boolean(isCapacityOverride),
          reason: 'Published from assignment builder',
          actorId: callerUid,
          createdAt: now,
        })
      }
    }

    // Publish all active groups that have a leader or members
    let publishedCount = 0
    const publishedGroupSnapshots = []
    for (const [gid, grp] of groupMap.entries()) {
      const memberSet = proposedByGroup.get(gid) || new Set()
      const members = [...memberSet]
        .map((uid) => userMap.get(uid))
        .filter(Boolean)
        .map((u) => toSanitizedMemberSnapshot(u))
        .sort((a, b) => a.fullName.localeCompare(b.fullName))

      const leaderUser = grp.leaderUid ? userMap.get(grp.leaderUid) : null
      const leaderProfile = grp.leaderUid ? leaderProfileMap.get(grp.leaderUid) : null
      const pubPayload = {
        groupId: gid,
        name: grp.name,
        description: grp.description,
        track: grp.track,
        capacity: grp.capacity,
        memberCount: members.length,
        leader: toSanitizedLeaderSnapshot(leaderUser, leaderProfile),
        members,
        publishedAt: grp.publishedAt || now,
        updatedAt: now,
      }

      tx.update(db.collection('groups').doc(gid), {
        memberCount: members.length,
        isPublished: true,
        publishedAt: grp.publishedAt || now,
        updatedAt: now,
      })

      tx.set(db.collection('publishedGroups').doc(gid), pubPayload)
      publishedGroupSnapshots.push(pubPayload)
      publishedCount += 1
    }

    // Clear published drafts and update preferenceConfig
    for (const dDoc of draftsSnap.docs) {
      tx.delete(dDoc.ref)
    }

    tx.set(
      db.collection('preferenceConfig').doc('current'),
      {
        isOpen: false,
        assignmentsPublished: true,
        publishedAt: now,
        publishedBy: callerUid,
        updatedAt: now,
      },
      { merge: true }
    )

    tx.set(db.collection('auditLogs').doc(), {
      actorId: callerUid,
      actorRole: 'admin',
      action: 'GROUP_ASSIGNMENTS_PUBLISHED',
      targetType: 'publishedGroups',
      targetId: 'batch',
      metadata: {
        publishedGroups: publishedCount,
        assignedDrafts: draftActions.length,
      },
      createdAt: now,
    })

    const assignedStudents = draftActions.map((d) => ({
      studentUid: d.studentUid,
      groupId: d.groupId,
      groupName: groupMap.get(d.groupId)?.name || 'Your Group',
    }))

    return {
      publishedGroups: publishedCount,
      assignedStudents: draftActions.length,
      publishedGroupSnapshots,
      assignedStudentsList: assignedStudents,
    }
  })

  await processPostPublishPhase3Updates({
    db,
    callerUid,
    publishedGroupSnapshots: result.publishedGroupSnapshots,
    assignedStudents: result.assignedStudentsList,
  }).catch(() => {})

  return {
    publishedGroups: result.publishedGroups,
    assignedStudents: result.assignedStudents,
  }
}
