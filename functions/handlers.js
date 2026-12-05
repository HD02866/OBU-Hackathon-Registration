import { FieldValue } from 'firebase-admin/firestore'
import { HttpsError } from 'firebase-functions/v2/https'
import { createSingleNotification } from './phase3Helpers.js'
import {
  ACCOUNT_STATUSES,
  ROLES,
  validateRegistrationInput,
} from './validators.js'

/**
 * Verifies caller authentication, active Admin Custom Claims, active Firestore Admin profile,
 * and checks that the caller's token has not been revoked via tokensValidAfterTime.
 */
export async function assertActiveAdmin(request, { auth, db }) {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Authentication is required.')
  }

  const callerUid = request.auth.uid
  if (request.auth.token?.role !== 'admin' || request.auth.token?.accountStatus !== 'active') {
    throw new HttpsError('permission-denied', 'Active administrator privileges are required.')
  }

  const [callerRecord, callerSnap] = await Promise.all([
    auth.getUser(callerUid),
    db.collection('users').doc(callerUid).get(),
  ])

  if (callerRecord.disabled) {
    throw new HttpsError('permission-denied', 'Administrator authentication account is disabled.')
  }

  if (callerRecord.tokensValidAfterTime) {
    const validAfterSeconds = Math.floor(Date.parse(callerRecord.tokensValidAfterTime) / 1000)
    const tokenAuthTime = Number(request.auth.token?.auth_time ?? 0)
    if (tokenAuthTime < validAfterSeconds) {
      throw new HttpsError('unauthenticated', 'Session has been revoked. Please sign in again.')
    }
  }

  if (!callerSnap.exists) {
    throw new HttpsError('permission-denied', 'Administrator profile not found.')
  }

  const callerData = callerSnap.data()
  if (callerData.role !== 'admin' || callerData.accountStatus !== 'active') {
    throw new HttpsError('permission-denied', 'Administrator account is not active.')
  }

  return { callerUid, callerData }
}

/**
 * Registers a pending student account with atomic Firestore uniqueness reservations
 * and explicit cleanup reconciliation if Auth rollback fails.
 */
export async function handleRegisterStudent(data, { auth, db }) {
  const { isValid, errors, normalized } = validateRegistrationInput(data)
  if (!isValid) {
    throw new HttpsError('invalid-argument', 'Please fix the highlighted registration errors.', {
      errors,
    })
  }

  const {
    fullName,
    studentId,
    studentIdKey,
    department,
    academicYear,
    email,
    username,
    password,
  } = normalized

  try {
    await auth.getUserByEmail(email)
    throw new HttpsError('already-exists', 'This email address is already registered.', {
      field: 'email',
    })
  } catch (err) {
    if (err instanceof HttpsError) throw err
    if (err.code !== 'auth/user-not-found') {
      throw new HttpsError('internal', 'Unable to verify email uniqueness.')
    }
  }

  const [usernameSnap, studentIdSnap, emailUsersSnap] = await Promise.all([
    db.collection('usernames').doc(username).get(),
    db.collection('studentIds').doc(studentIdKey).get(),
    db.collection('users').where('emailLower', '==', email).limit(1).get(),
  ])

  if (usernameSnap.exists) {
    throw new HttpsError('already-exists', 'This username is already taken.', {
      field: 'username',
    })
  }
  if (studentIdSnap.exists) {
    throw new HttpsError('already-exists', 'This Student ID is already registered.', {
      field: 'studentId',
    })
  }
  if (!emailUsersSnap.empty) {
    throw new HttpsError('already-exists', 'This email address is already registered.', {
      field: 'email',
    })
  }

  let createdUser
  try {
    createdUser = await auth.createUser({
      email,
      password,
      displayName: fullName,
    })
  } catch (err) {
    if (err.code === 'auth/email-already-exists') {
      throw new HttpsError('already-exists', 'This email address is already registered.', {
        field: 'email',
      })
    }
    throw new HttpsError('internal', 'Could not create authentication account.')
  }

  try {
    await auth.setCustomUserClaims(createdUser.uid, {
      role: 'student',
      accountStatus: 'pending',
    })

    await db.runTransaction(async (tx) => {
      const uRef = db.collection('usernames').doc(username)
      const sRef = db.collection('studentIds').doc(studentIdKey)
      const profileRef = db.collection('users').doc(createdUser.uid)
      const auditRef = db.collection('auditLogs').doc()

      const [uDoc, sDoc] = await Promise.all([tx.get(uRef), tx.get(sRef)])
      if (uDoc.exists) {
        throw new HttpsError('already-exists', 'This username is already taken.', {
          field: 'username',
        })
      }
      if (sDoc.exists) {
        throw new HttpsError('already-exists', 'This Student ID is already registered.', {
          field: 'studentId',
        })
      }

      const now = FieldValue.serverTimestamp()

      tx.set(uRef, {
        uid: createdUser.uid,
        createdAt: now,
      })

      tx.set(sRef, {
        uid: createdUser.uid,
        createdAt: now,
      })

      tx.set(profileRef, {
        uid: createdUser.uid,
        fullName,
        studentId,
        studentIdUpper: studentId,
        department,
        academicYear,
        email,
        emailLower: email,
        username,
        usernameLower: username,
        role: 'student',
        accountStatus: 'pending',
        profilePhotoUrl: '',
        bio: '',
        groupIds: [],
        managedGroupIds: [],
        approvedAt: null,
        approvedBy: null,
        rejectedAt: null,
        rejectedBy: null,
        rejectionReason: null,
        createdAt: now,
        updatedAt: now,
      })

      tx.set(auditRef, {
        actorId: createdUser.uid,
        actorRole: 'student',
        action: 'STUDENT_REGISTERED',
        targetType: 'user',
        targetId: createdUser.uid,
        metadata: {
          department,
          academicYear,
          initialStatus: 'pending',
        },
        createdAt: now,
      })
    })

    return {
      uid: createdUser.uid,
      accountStatus: 'pending',
      role: 'student',
    }
  } catch (err) {
    // Attempt Auth rollback; record reconciliation entry if cleanup fails (never log password).
    try {
      await auth.deleteUser(createdUser.uid)
    } catch (cleanupErr) {
      console.error(
        `[Registration Cleanup Failure] Failed to remove orphaned Auth user ${createdUser.uid}: ${cleanupErr?.message}`
      )
      await db
        .collection('reconciliationQueue')
        .doc(createdUser.uid)
        .set({
          type: 'ORPHANED_AUTH_USER',
          uid: createdUser.uid,
          emailLower: email,
          usernameLower: username,
          studentIdUpper: studentId,
          cleanupError: String(cleanupErr?.message || 'Unknown cleanup error').slice(0, 300),
          resolved: false,
          createdAt: FieldValue.serverTimestamp(),
        })
        .catch(() => {})
    }

    if (err instanceof HttpsError) throw err
    throw new HttpsError('internal', 'Registration failed while saving profile.')
  }
}

/**
 * Transactional Admin review of pending registration (pending -> active | rejected).
 * Revokes refresh tokens on rejection. Compensates Firestore if Custom Claims sync fails.
 */
export async function handleReviewRegistration(request, { auth, db }) {
  const { callerUid } = await assertActiveAdmin(request, { auth, db })

  const targetUid = String(request.data?.targetUid ?? '').trim()
  const decision = String(request.data?.decision ?? '').trim()
  const reason = String(request.data?.reason ?? '').trim().slice(0, 300)

  if (!targetUid) {
    throw new HttpsError('invalid-argument', 'targetUid is required.')
  }
  if (decision !== 'approve' && decision !== 'reject') {
    throw new HttpsError('invalid-argument', 'decision must be "approve" or "reject".')
  }

  const nextStatus = decision === 'approve' ? 'active' : 'rejected'
  const targetRef = db.collection('users').doc(targetUid)
  const auditRef = db.collection('auditLogs').doc()

  const txResult = await db.runTransaction(async (tx) => {
    const targetSnap = await tx.get(targetRef)
    if (!targetSnap.exists) {
      throw new HttpsError('not-found', 'User profile not found.')
    }

    const targetData = targetSnap.data()
    if (targetData.accountStatus !== 'pending') {
      throw new HttpsError(
        'failed-precondition',
        `Only pending accounts can be reviewed (current status: ${targetData.accountStatus}).`
      )
    }

    const targetRole = ROLES.includes(targetData.role) ? targetData.role : 'student'
    const now = FieldValue.serverTimestamp()

    const updatePayload =
      decision === 'approve'
        ? {
            accountStatus: 'active',
            approvedAt: now,
            approvedBy: callerUid,
            rejectedAt: null,
            rejectedBy: null,
            rejectionReason: null,
            updatedAt: now,
          }
        : {
            accountStatus: 'rejected',
            rejectedAt: now,
            rejectedBy: callerUid,
            rejectionReason: reason || 'Registration request declined by administrator.',
            updatedAt: now,
          }

    tx.update(targetRef, updatePayload)
    tx.set(auditRef, {
      actorId: callerUid,
      actorRole: 'admin',
      action: decision === 'approve' ? 'REGISTRATION_APPROVED' : 'REGISTRATION_REJECTED',
      targetType: 'user',
      targetId: targetUid,
      before: { accountStatus: targetData.accountStatus, role: targetData.role },
      after: { accountStatus: nextStatus, role: targetRole },
      metadata: reason ? { reason } : {},
      createdAt: now,
    })

    return {
      targetRole,
      previousData: {
        accountStatus: targetData.accountStatus,
        approvedAt: targetData.approvedAt ?? null,
        approvedBy: targetData.approvedBy ?? null,
        rejectedAt: targetData.rejectedAt ?? null,
        rejectedBy: targetData.rejectedBy ?? null,
        rejectionReason: targetData.rejectionReason ?? null,
      },
    }
  })

  try {
    await auth.setCustomUserClaims(targetUid, {
      role: txResult.targetRole,
      accountStatus: nextStatus,
    })
    if (nextStatus === 'rejected') {
      await auth.revokeRefreshTokens(targetUid)
    }
  } catch (err) {
    // Compensating rollback to keep Firestore and Auth Custom Claims consistent
    await targetRef
      .update({
        ...txResult.previousData,
        updatedAt: FieldValue.serverTimestamp(),
      })
      .catch(() => {})
    await db
      .collection('auditLogs')
      .add({
        actorId: callerUid,
        actorRole: 'admin',
        action: 'REGISTRATION_REVIEW_REVERTED',
        targetType: 'user',
        targetId: targetUid,
        metadata: { error: String(err?.message || 'Claims update failed').slice(0, 200) },
        createdAt: FieldValue.serverTimestamp(),
      })
      .catch(() => {})
    throw new HttpsError('internal', 'Failed to synchronize security claims. Review was reverted.')
  }

  await createSingleNotification(db, {
    recipientUid: targetUid,
    type: 'registration',
    title: decision === 'approve' ? 'Registration Approved' : 'Registration Declined',
    body:
      decision === 'approve'
        ? 'Your OBU Tech Builders account is now active. Welcome to the community!'
        : reason || 'Your registration request was declined by an administrator.',
    link: decision === 'approve' ? '/student' : '/account-status',
    metadata: { decision },
  }).catch(() => {})

  return { uid: targetUid, accountStatus: nextStatus, role: txResult.targetRole }
}

/**
 * Transactional Admin update for user role or accountStatus.
 * Revokes refresh tokens whenever access is restricted or role changes.
 */
export async function handleUpdateUserRoleAndStatus(request, { auth, db }) {
  const { callerUid } = await assertActiveAdmin(request, { auth, db })

  const targetUid = String(request.data?.targetUid ?? '').trim()
  const nextRole = request.data?.role ? String(request.data.role).trim() : null
  const nextStatus = request.data?.accountStatus ? String(request.data.accountStatus).trim() : null
  const reason = String(request.data?.reason ?? '').trim().slice(0, 300)

  if (!targetUid) {
    throw new HttpsError('invalid-argument', 'targetUid is required.')
  }
  if (targetUid === callerUid) {
    throw new HttpsError(
      'failed-precondition',
      'Administrators cannot modify their own role or account status here.'
    )
  }
  if (nextRole !== null && !ROLES.includes(nextRole)) {
    throw new HttpsError('invalid-argument', 'Invalid role.')
  }
  if (nextStatus !== null && !ACCOUNT_STATUSES.includes(nextStatus)) {
    throw new HttpsError('invalid-argument', 'Invalid account status.')
  }
  if (nextRole === null && nextStatus === null) {
    throw new HttpsError('invalid-argument', 'Provide role or accountStatus to update.')
  }

  const targetRef = db.collection('users').doc(targetUid)
  const auditRef = db.collection('auditLogs').doc()

  const txResult = await db.runTransaction(async (tx) => {
    const targetSnap = await tx.get(targetRef)
    if (!targetSnap.exists) {
      throw new HttpsError('not-found', 'User profile not found.')
    }

    const targetData = targetSnap.data()
    const resolvedRole = nextRole ?? targetData.role
    const resolvedStatus = nextStatus ?? targetData.accountStatus

    // Protect active groups: require unassigning a leader from active groups before demoting/restricting
    const managedGroups = Array.isArray(targetData.managedGroupIds) ? targetData.managedGroupIds : []
    if (
      targetData.role === 'leader' &&
      (resolvedRole !== 'leader' || resolvedStatus !== 'active') &&
      managedGroups.length > 0
    ) {
      throw new HttpsError(
        'failed-precondition',
        'Unassign this leader from their active group before removing the Leader role or restricting access.'
      )
    }

    const leaderProfileRef = db.collection('leaderProfiles').doc(targetUid)
    const leaderProfileSnap = await tx.get(leaderProfileRef)
    const configRef = db.collection('preferenceConfig').doc('current')
    const configSnap = await tx.get(configRef)

    const now = FieldValue.serverTimestamp()

    tx.update(targetRef, {
      role: resolvedRole,
      accountStatus: resolvedStatus,
      updatedAt: now,
    })

    if (leaderProfileSnap.exists && (resolvedRole !== 'leader' || resolvedStatus !== 'active')) {
      tx.update(leaderProfileRef, {
        status: 'inactive',
        isAvailableForPreference: false,
        updatedAt: now,
      })
      if (configSnap.exists) {
        const currentPub = Array.isArray(configSnap.data().publishedLeaderIds)
          ? configSnap.data().publishedLeaderIds
          : []
        if (currentPub.includes(targetUid)) {
          tx.update(configRef, {
            publishedLeaderIds: currentPub.filter((id) => id !== targetUid),
            updatedAt: now,
          })
        }
      }
    }

    tx.set(auditRef, {
      actorId: callerUid,
      actorRole: 'admin',
      action: 'USER_ROLE_STATUS_UPDATED',
      targetType: 'user',
      targetId: targetUid,
      before: { role: targetData.role, accountStatus: targetData.accountStatus },
      after: { role: resolvedRole, accountStatus: resolvedStatus },
      metadata: reason ? { reason } : {},
      createdAt: now,
    })

    return {
      previousRole: targetData.role,
      previousStatus: targetData.accountStatus,
      resolvedRole,
      resolvedStatus,
    }
  })

  try {
    await auth.setCustomUserClaims(targetUid, {
      role: txResult.resolvedRole,
      accountStatus: txResult.resolvedStatus,
    })

    const shouldRevoke =
      txResult.resolvedStatus !== 'active' || txResult.resolvedRole !== txResult.previousRole
    if (shouldRevoke) {
      await auth.revokeRefreshTokens(targetUid)
    }
  } catch (err) {
    await targetRef
      .update({
        role: txResult.previousRole,
        accountStatus: txResult.previousStatus,
        updatedAt: FieldValue.serverTimestamp(),
      })
      .catch(() => {})
    await db
      .collection('auditLogs')
      .add({
        actorId: callerUid,
        actorRole: 'admin',
        action: 'USER_ROLE_STATUS_REVERTED',
        targetType: 'user',
        targetId: targetUid,
        metadata: { error: String(err?.message || 'Claims update failed').slice(0, 200) },
        createdAt: FieldValue.serverTimestamp(),
      })
      .catch(() => {})
    throw new HttpsError('internal', 'Failed to synchronize security claims. Update was reverted.')
  }

  await createSingleNotification(db, {
    recipientUid: targetUid,
    type: 'account_status',
    title: 'Account Role or Status Updated',
    body: `Your account is now ${txResult.resolvedStatus} (${txResult.resolvedRole}).`,
    link: txResult.resolvedStatus === 'active' ? '/dashboard' : '/account-status',
    metadata: { role: txResult.resolvedRole, accountStatus: txResult.resolvedStatus },
  }).catch(() => {})

  return {
    uid: targetUid,
    role: txResult.resolvedRole,
    accountStatus: txResult.resolvedStatus,
  }
}
