// @vitest-environment node
import fs from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing'
import { doc, getDoc, getDocs, collection, setDoc, updateDoc, deleteDoc } from 'firebase/firestore'
import { deleteObject, getBytes, ref, uploadBytes } from 'firebase/storage'

const PROJECT_ID = 'obu-hackathon-competition'

let testEnv

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: fs.readFileSync(path.resolve('firestore.rules'), 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
    storage: {
      rules: fs.readFileSync(path.resolve('storage.rules'), 'utf8'),
      host: '127.0.0.1',
      port: 9199,
    },
  })
})

afterAll(async () => {
  if (testEnv) await testEnv.cleanup()
})

beforeEach(async () => {
  await testEnv.clearFirestore()
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore()
    await setDoc(doc(db, 'users', 'admin1'), {
      uid: 'admin1',
      fullName: 'Admin One',
      role: 'admin',
      accountStatus: 'active',
    })
    await setDoc(doc(db, 'users', 'leader1'), {
      uid: 'leader1',
      fullName: 'Leader One',
      role: 'leader',
      accountStatus: 'active',
      managedGroupIds: ['grp1'],
    })
    await setDoc(doc(db, 'users', 'leader2'), {
      uid: 'leader2',
      fullName: 'Leader Two',
      role: 'leader',
      accountStatus: 'active',
      managedGroupIds: ['grp2'],
    })
    await setDoc(doc(db, 'users', 'studentActive'), {
      uid: 'studentActive',
      fullName: 'Active Student',
      bio: 'Hello',
      role: 'student',
      accountStatus: 'active',
      groupIds: ['grp1'],
    })
    await setDoc(doc(db, 'leaderProfiles', 'leader1'), {
      uid: 'leader1',
      isAvailableForPreference: true,
      status: 'active',
    })
    await setDoc(doc(db, 'leaderProfiles', 'leader2'), {
      uid: 'leader2',
      isAvailableForPreference: false,
      status: 'active',
    })
    await setDoc(doc(db, 'groups', 'grp1'), {
      id: 'grp1',
      name: 'Group One',
      leaderUid: 'leader1',
      status: 'active',
    })
    await setDoc(doc(db, 'groups', 'grp2'), {
      id: 'grp2',
      name: 'Group Two',
      leaderUid: 'leader2',
      status: 'active',
    })
    await setDoc(doc(db, 'groupMemberships', 'grp1_studentActive'), {
      groupId: 'grp1',
      userId: 'studentActive',
      status: 'active',
    })
    await setDoc(doc(db, 'groupMemberships', 'grp2_otherStudent'), {
      groupId: 'grp2',
      userId: 'otherStudent',
      status: 'active',
    })
    await setDoc(doc(db, 'preferenceConfig', 'current'), {
      isOpen: true,
      publishedLeaderIds: ['leader1'],
    })
    await setDoc(doc(db, 'leaderPreferences', 'studentActive'), {
      uid: 'studentActive',
      rankedLeaderIds: ['leader1'],
    })
    await setDoc(doc(db, 'leaderPreferences', 'otherStudent'), {
      uid: 'otherStudent',
      rankedLeaderIds: ['leader1'],
    })
    await setDoc(doc(db, 'assignmentDrafts', 'studentActive'), {
      studentUid: 'studentActive',
      groupId: 'grp1',
    })
    await setDoc(doc(db, 'publishedGroups', 'grp1'), {
      groupId: 'grp1',
      name: 'Group One',
    })
    await setDoc(doc(db, 'membershipHistory', 'hist1'), { action: 'assign' })
    await setDoc(doc(db, 'users', 'studentPending'), {
      uid: 'studentPending',
      fullName: 'Pending Student',
      role: 'student',
      accountStatus: 'pending',
    })
    await setDoc(doc(db, 'users', 'studentSuspended'), {
      uid: 'studentSuspended',
      fullName: 'Suspended Student',
      role: 'student',
      accountStatus: 'suspended',
    })
    await setDoc(doc(db, 'users', 'studentInactive'), {
      uid: 'studentInactive',
      fullName: 'Inactive Student',
      role: 'student',
      accountStatus: 'inactive',
    })
    await setDoc(doc(db, 'users', 'studentRejected'), {
      uid: 'studentRejected',
      fullName: 'Rejected Student',
      role: 'student',
      accountStatus: 'rejected',
    })
    await setDoc(doc(db, 'students', 'legacy1'), {
      name: 'Legacy Hackathon Student',
      studentId: 'OBU/2021/CS/001',
    })
    await setDoc(doc(db, 'usernames', 'active_student'), { uid: 'studentActive' })
    await setDoc(doc(db, 'studentIds', 'T0JVLzIwMjEvQ1MvMDAx'), { uid: 'studentActive' })
    await setDoc(doc(db, 'auditLogs', 'log1'), { action: 'INIT' })
    await setDoc(doc(db, 'reconciliationQueue', 'rec1'), { uid: 'orphan1' })
    // Phase 3 fixtures
    await setDoc(doc(db, 'announcements', 'annCommunity'), {
      status: 'published',
      scope: 'community',
      targetGroupIds: [],
      authorUid: 'admin1',
    })
    await setDoc(doc(db, 'announcements', 'annGrp1'), {
      status: 'published',
      scope: 'groups',
      targetGroupIds: ['grp1'],
      authorUid: 'leader1',
    })
    await setDoc(doc(db, 'announcements', 'annGrp2Draft'), {
      status: 'draft',
      scope: 'groups',
      targetGroupIds: ['grp2'],
      authorUid: 'leader2',
    })
    await setDoc(doc(db, 'announcements', 'annGrp2Published'), {
      status: 'published',
      scope: 'groups',
      targetGroupIds: ['grp2'],
      authorUid: 'leader2',
    })
    await setDoc(doc(db, 'notifications', 'notifStudent'), {
      recipientUid: 'studentActive',
      isRead: false,
      readAt: null,
    })
    await setDoc(doc(db, 'notifications', 'notifLeader'), {
      recipientUid: 'leader1',
      isRead: false,
      readAt: null,
    })
    await setDoc(doc(db, 'conversations', 'conv1'), {
      participantIds: ['studentActive', 'leader1'],
    })
    await setDoc(doc(db, 'messages', 'msg1'), {
      conversationId: 'conv1',
      participantIds: ['studentActive', 'leader1'],
      body: 'Hello leader',
    })
    await setDoc(doc(db, 'questions', 'qAssigned'), {
      authorUid: 'studentActive',
      assignedLeaderUid: 'leader1',
      status: 'In Progress',
    })
    await setDoc(doc(db, 'questions', 'qUnassigned'), {
      authorUid: 'otherStudent',
      assignedLeaderUid: null,
      status: 'Submitted',
    })
    await setDoc(doc(db, 'projects', 'projGrp1'), {
      groupId: 'grp1',
      memberUids: ['studentActive'],
      invitedUids: [],
    })
    await setDoc(doc(db, 'activities', 'actGrp2'), {
      scope: 'group',
      groupId: 'grp2',
    })
  })
})

describe('Firestore Security Rules (Phase 1.2)', () => {
  it('blocks unauthenticated users from reading or writing all collections', async () => {
    const guestDb = testEnv.unauthenticatedContext().firestore()
    await assertFails(getDoc(doc(guestDb, 'users', 'studentActive')))
    await assertFails(getDocs(collection(guestDb, 'users')))
    await assertFails(getDocs(collection(guestDb, 'students')))
    await assertFails(getDoc(doc(guestDb, 'usernames', 'active_student')))
    await assertFails(setDoc(doc(guestDb, 'usernames', 'stolen'), { uid: 'guest' }))
    await assertFails(getDoc(doc(guestDb, 'studentIds', 'T0JVLzIwMjEvQ1MvMDAx')))
    await assertFails(setDoc(doc(guestDb, 'studentIds', 'stolen_id'), { uid: 'guest' }))
    await assertFails(getDoc(doc(guestDb, 'auditLogs', 'log1')))
    await assertFails(getDoc(doc(guestDb, 'reconciliationQueue', 'rec1')))
    await assertFails(
      setDoc(doc(guestDb, 'users', 'fakeAdmin'), { role: 'admin', accountStatus: 'active' })
    )
  })

  it('restricts pending, inactive, and rejected users to reading own profile only', async () => {
    const cases = [
      { uid: 'studentPending', status: 'pending' },
      { uid: 'studentInactive', status: 'inactive' },
      { uid: 'studentRejected', status: 'rejected' },
    ]

    for (const c of cases) {
      const db = testEnv
        .authenticatedContext(c.uid, { role: 'student', accountStatus: c.status })
        .firestore()

      await assertSucceeds(getDoc(doc(db, 'users', c.uid)))
      await assertFails(getDocs(collection(db, 'users')))
      await assertFails(getDoc(doc(db, 'users', 'studentActive')))
      await assertFails(updateDoc(doc(db, 'users', c.uid), { bio: 'Trying update' }))
      await assertFails(updateDoc(doc(db, 'users', c.uid), { accountStatus: 'active' }))
    }
  })

  it('prevents active student from escalating role, invalidating profile fields, or reading others', async () => {
    const studentDb = testEnv
      .authenticatedContext('studentActive', { role: 'student', accountStatus: 'active' })
      .firestore()

    // Allowed safe profile updates
    await assertSucceeds(getDoc(doc(studentDb, 'users', 'studentActive')))
    await assertSucceeds(
      updateDoc(doc(studentDb, 'users', 'studentActive'), {
        fullName: 'Active Student Updated',
        bio: 'Building systems at OBU',
        profilePhotoUrl:
          'https://firebasestorage.googleapis.com/v0/b/obu-hackathon-competition.firebasestorage.app/o/users%2FstudentActive%2Fprofile%2Favatar.png?alt=media&token=test',
      })
    )

    // Field validation failures (F-05)
    await assertFails(
      updateDoc(doc(studentDb, 'users', 'studentActive'), { bio: 'x'.repeat(301) })
    )
    await assertFails(updateDoc(doc(studentDb, 'users', 'studentActive'), { bio: { nested: 1 } }))
    await assertFails(
      updateDoc(doc(studentDb, 'users', 'studentActive'), {
        profilePhotoUrl: 'javascript:alert(1)',
      })
    )
    await assertFails(
      updateDoc(doc(studentDb, 'users', 'studentActive'), {
        profilePhotoUrl: 'https://evil.com/avatar.png',
      })
    )
    await assertFails(
      updateDoc(doc(studentDb, 'users', 'studentActive'), {
        profilePhotoUrl:
          'http://127.0.0.1:9199/v0/b/obu-hackathon-competition.firebasestorage.app/o/users%2FstudentActive%2Fprofile%2Favatar.png',
      })
    )
    await assertFails(
      updateDoc(doc(studentDb, 'users', 'studentActive'), {
        profilePhotoUrl:
          'https://firebasestorage.googleapis.com/v0/b/obu-hackathon-competition.firebasestorage.app/o/users%2FotherStudent%2Fprofile%2Favatar.png',
      })
    )
    await assertFails(updateDoc(doc(studentDb, 'users', 'studentActive'), { fullName: 'A' }))

    // Privilege escalation & protected field modifications denied
    await assertFails(updateDoc(doc(studentDb, 'users', 'studentActive'), { role: 'admin' }))
    await assertFails(updateDoc(doc(studentDb, 'users', 'studentActive'), { role: 'leader' }))
    await assertFails(
      updateDoc(doc(studentDb, 'users', 'studentActive'), { accountStatus: 'suspended' })
    )
    await assertFails(updateDoc(doc(studentDb, 'users', 'studentActive'), { groupIds: ['g1'] }))
    await assertFails(updateDoc(doc(studentDb, 'users', 'studentActive'), { isAdmin: true }))
    await assertFails(
      updateDoc(doc(studentDb, 'users', 'studentActive'), { studentId: 'OBU/9999/CS/999' })
    )

    // Cross-user, index, legacy, and audit isolation
    await assertFails(getDoc(doc(studentDb, 'users', 'admin1')))
    await assertFails(getDocs(collection(studentDb, 'users')))
    await assertFails(getDocs(collection(studentDb, 'students')))
    await assertFails(getDocs(collection(studentDb, 'auditLogs')))
    await assertFails(setDoc(doc(studentDb, 'auditLogs', 'forged'), { action: 'FORGED' }))
    await assertFails(getDoc(doc(studentDb, 'usernames', 'active_student')))
    await assertFails(getDoc(doc(studentDb, 'studentIds', 'T0JVLzIwMjEvQ1MvMDAx')))
    await assertFails(deleteDoc(doc(studentDb, 'users', 'studentActive')))
  })

  it('enforces leader isolation in Phase 1 and prevents leader self-promotion', async () => {
    const leaderDb = testEnv
      .authenticatedContext('leader1', { role: 'leader', accountStatus: 'active' })
      .firestore()

    await assertSucceeds(getDoc(doc(leaderDb, 'users', 'leader1')))
    await assertFails(getDoc(doc(leaderDb, 'users', 'leader2')))
    await assertFails(getDoc(doc(leaderDb, 'users', 'studentActive')))
    await assertFails(getDocs(collection(leaderDb, 'users')))
    await assertFails(getDocs(collection(leaderDb, 'students')))
    await assertFails(getDocs(collection(leaderDb, 'auditLogs')))
    await assertFails(updateDoc(doc(leaderDb, 'users', 'leader1'), { role: 'admin' }))
  })

  it('blocks suspended user immediately even if JWT token still carries stale active claim', async () => {
    const staleSuspendedDb = testEnv
      .authenticatedContext('studentSuspended', { role: 'student', accountStatus: 'active' })
      .firestore()

    await assertSucceeds(getDoc(doc(staleSuspendedDb, 'users', 'studentSuspended')))
    await assertFails(
      updateDoc(doc(staleSuspendedDb, 'users', 'studentSuspended'), { bio: 'Bypass attempt' })
    )
  })

  it('allows active admin read access while protecting immutable identity/role/audit records', async () => {
    const adminDb = testEnv
      .authenticatedContext('admin1', { role: 'admin', accountStatus: 'active' })
      .firestore()

    await assertSucceeds(getDocs(collection(adminDb, 'users')))
    await assertSucceeds(getDoc(doc(adminDb, 'students', 'legacy1')))
    await assertSucceeds(getDoc(doc(adminDb, 'auditLogs', 'log1')))
    await assertSucceeds(getDoc(doc(adminDb, 'reconciliationQueue', 'rec1')))

    // Legacy students, auditLogs, reconciliationQueue, and user deletions remain blocked
    await assertFails(deleteDoc(doc(adminDb, 'students', 'legacy1')))
    await assertFails(setDoc(doc(adminDb, 'auditLogs', 'forged'), { action: 'FORGED' }))
    await assertFails(setDoc(doc(adminDb, 'reconciliationQueue', 'fake'), { uid: 'x' }))
    await assertFails(deleteDoc(doc(adminDb, 'users', 'studentActive')))

    // Role/status/identity mutations must go through Cloud Functions, not client SDK
    await assertFails(updateDoc(doc(adminDb, 'users', 'studentActive'), { role: 'leader' }))
    await assertFails(
      updateDoc(doc(adminDb, 'users', 'studentActive'), { accountStatus: 'suspended' })
    )
    await assertFails(
      updateDoc(doc(adminDb, 'users', 'studentActive'), { username: 'hijacked' })
    )
  })

  it('enforces Phase 2 group, membership, leader profile, preference privacy & publishedGroups rules', async () => {
    const guestDb = testEnv.unauthenticatedContext().firestore()
    const pendingDb = testEnv
      .authenticatedContext('studentPending', { role: 'student', accountStatus: 'pending' })
      .firestore()
    const studentDb = testEnv
      .authenticatedContext('studentActive', { role: 'student', accountStatus: 'active' })
      .firestore()
    const leaderDb = testEnv
      .authenticatedContext('leader1', { role: 'leader', accountStatus: 'active' })
      .firestore()
    const adminDb = testEnv
      .authenticatedContext('admin1', { role: 'admin', accountStatus: 'active' })
      .firestore()

    // Unauthenticated & pending blocked from publishedGroups and preferences
    await assertFails(getDoc(doc(guestDb, 'publishedGroups', 'grp1')))
    await assertFails(getDoc(doc(pendingDb, 'publishedGroups', 'grp1')))
    await assertFails(getDoc(doc(guestDb, 'leaderPreferences', 'studentActive')))

    // Active student: reads publishedGroups, available leaderProfiles, own group, own preference
    await assertSucceeds(getDoc(doc(studentDb, 'publishedGroups', 'grp1')))
    await assertSucceeds(getDoc(doc(studentDb, 'leaderProfiles', 'leader1')))
    await assertFails(getDoc(doc(studentDb, 'leaderProfiles', 'leader2'))) // unpublished
    await assertSucceeds(getDoc(doc(studentDb, 'groups', 'grp1')))
    await assertFails(getDoc(doc(studentDb, 'groups', 'grp2')))
    await assertSucceeds(getDoc(doc(studentDb, 'groupMemberships', 'grp1_studentActive')))
    await assertFails(getDoc(doc(studentDb, 'groupMemberships', 'grp2_otherStudent')))

    // Preference privacy: student reads own only, never others or list, never writes directly
    await assertSucceeds(getDoc(doc(studentDb, 'leaderPreferences', 'studentActive')))
    await assertFails(getDoc(doc(studentDb, 'leaderPreferences', 'otherStudent')))
    await assertFails(getDocs(collection(studentDb, 'leaderPreferences')))
    await assertFails(
      setDoc(doc(studentDb, 'leaderPreferences', 'studentActive'), { rankedLeaderIds: ['leader1'] })
    )
    await assertFails(getDoc(doc(studentDb, 'assignmentDrafts', 'studentActive')))

    // Leader isolation: leader1 reads grp1 & grp1 memberships, denied grp2, denied student preferences
    await assertSucceeds(getDoc(doc(leaderDb, 'groups', 'grp1')))
    await assertFails(getDoc(doc(leaderDb, 'groups', 'grp2')))
    await assertSucceeds(getDoc(doc(leaderDb, 'groupMemberships', 'grp1_studentActive')))
    await assertFails(getDoc(doc(leaderDb, 'groupMemberships', 'grp2_otherStudent')))
    await assertFails(getDoc(doc(leaderDb, 'leaderPreferences', 'studentActive')))
    await assertFails(getDocs(collection(leaderDb, 'leaderPreferences')))
    await assertFails(getDocs(collection(leaderDb, 'assignmentDrafts')))
    await assertFails(setDoc(doc(leaderDb, 'publishedGroups', 'grp1'), { name: 'Hacked' }))

    // Admin read access & client-write blocks (must go through Cloud Functions)
    await assertSucceeds(getDocs(collection(adminDb, 'leaderPreferences')))
    await assertSucceeds(getDocs(collection(adminDb, 'assignmentDrafts')))
    await assertSucceeds(getDocs(collection(adminDb, 'membershipHistory')))
    await assertFails(setDoc(doc(adminDb, 'groups', 'clientGrp'), { name: 'Bypass' }))
    await assertFails(setDoc(doc(adminDb, 'publishedGroups', 'clientPub'), { name: 'Bypass' }))
  })

  it('enforces Phase 3 announcement targeting, notification privacy, messaging, questions, and profile updates', async () => {
    const studentDb = testEnv
      .authenticatedContext('studentActive', { role: 'student', accountStatus: 'active' })
      .firestore()
    const leader1Db = testEnv
      .authenticatedContext('leader1', { role: 'leader', accountStatus: 'active' })
      .firestore()
    const leader2Db = testEnv
      .authenticatedContext('leader2', { role: 'leader', accountStatus: 'active' })
      .firestore()
    const adminDb = testEnv
      .authenticatedContext('admin1', { role: 'admin', accountStatus: 'active' })
      .firestore()

    // Announcement targeting & draft isolation
    await assertSucceeds(getDoc(doc(studentDb, 'announcements', 'annCommunity')))
    await assertSucceeds(getDoc(doc(studentDb, 'announcements', 'annGrp1')))
    await assertFails(getDoc(doc(studentDb, 'announcements', 'annGrp2Draft')))
    await assertFails(getDoc(doc(studentDb, 'announcements', 'annGrp2Published')))
    await assertSucceeds(getDoc(doc(leader2Db, 'announcements', 'annGrp2Published')))
    await assertSucceeds(getDoc(doc(leader2Db, 'announcements', 'annGrp2Draft')))
    await assertFails(getDoc(doc(leader1Db, 'announcements', 'annGrp2Draft')))
    await assertFails(setDoc(doc(leader1Db, 'announcements', 'forged'), { scope: 'community' }))

    // Notification privacy (owner-only read and isRead/readAt toggle)
    await assertSucceeds(getDoc(doc(studentDb, 'notifications', 'notifStudent')))
    await assertSucceeds(
      updateDoc(doc(studentDb, 'notifications', 'notifStudent'), { isRead: true, readAt: 123 })
    )
    await assertFails(getDoc(doc(studentDb, 'notifications', 'notifLeader')))
    await assertFails(getDoc(doc(adminDb, 'notifications', 'notifStudent')))
    await assertFails(
      updateDoc(doc(leader1Db, 'notifications', 'notifStudent'), { isRead: true })
    )
    await assertFails(setDoc(doc(studentDb, 'notifications', 'fake'), { recipientUid: 'studentActive' }))

    // Conversation & message participant restrictions
    await assertSucceeds(getDoc(doc(studentDb, 'conversations', 'conv1')))
    await assertSucceeds(getDoc(doc(leader1Db, 'messages', 'msg1')))
    await assertFails(getDoc(doc(leader2Db, 'conversations', 'conv1')))
    await assertFails(getDoc(doc(leader2Db, 'messages', 'msg1')))
    await assertFails(getDoc(doc(adminDb, 'messages', 'msg1')))
    await assertFails(
      setDoc(doc(studentDb, 'messages', 'forgedMsg'), {
        conversationId: 'conv1',
        participantIds: ['studentActive', 'leader1'],
        body: 'Bypass',
      })
    )

    // Question ownership & assigned-leader isolation
    await assertSucceeds(getDoc(doc(studentDb, 'questions', 'qAssigned')))
    await assertFails(getDoc(doc(studentDb, 'questions', 'qUnassigned')))
    await assertSucceeds(getDoc(doc(leader1Db, 'questions', 'qAssigned')))
    await assertFails(getDoc(doc(leader1Db, 'questions', 'qUnassigned')))
    await assertFails(getDoc(doc(leader2Db, 'questions', 'qAssigned')))
    await assertSucceeds(getDoc(doc(adminDb, 'questions', 'qUnassigned')))

    // Projects & activities group isolation
    await assertSucceeds(getDoc(doc(studentDb, 'projects', 'projGrp1')))
    await assertFails(getDoc(doc(leader2Db, 'projects', 'projGrp1')))
    await assertFails(getDoc(doc(studentDb, 'activities', 'actGrp2')))

    // Phase 3 permitted student profile fields (skills, interests, department, academicYear)
    await assertSucceeds(
      updateDoc(doc(studentDb, 'users', 'studentActive'), {
        fullName: 'Active Student Updated',
        department: 'Software Engineering',
        academicYear: '4th Year',
        skills: ['React', 'Firebase'],
        interests: ['Cloud'],
      })
    )
    await assertFails(
      updateDoc(doc(studentDb, 'users', 'studentActive'), {
        fullName: 'Active Student Updated',
        skills: new Array(16).fill('x'),
      })
    )
  })
})

describe('Storage Security Rules (Phase 1.2)', () => {
  it('enforces owner/admin privacy, status restrictions, size limits, MIME checks, and delete ownership', async () => {
    const guestStorage = testEnv.unauthenticatedContext().storage()
    const studentStorage = testEnv
      .authenticatedContext('studentActive', { role: 'student', accountStatus: 'active' })
      .storage()
    const leaderStorage = testEnv
      .authenticatedContext('leader1', { role: 'leader', accountStatus: 'active' })
      .storage()
    const adminStorage = testEnv
      .authenticatedContext('admin1', { role: 'admin', accountStatus: 'active' })
      .storage()
    const pendingStorage = testEnv
      .authenticatedContext('studentPending', { role: 'student', accountStatus: 'pending' })
      .storage()
    const suspendedStorage = testEnv
      .authenticatedContext('studentSuspended', { role: 'student', accountStatus: 'suspended' })
      .storage()
    const inactiveStorage = testEnv
      .authenticatedContext('studentInactive', { role: 'student', accountStatus: 'inactive' })
      .storage()
    const rejectedStorage = testEnv
      .authenticatedContext('studentRejected', { role: 'student', accountStatus: 'rejected' })
      .storage()

    const smallPng = new Uint8Array([137, 80, 78, 71])
    const oversizedPng = new Uint8Array(2 * 1024 * 1024 + 1)

    // Authorized upload & owner read
    await assertSucceeds(
      uploadBytes(ref(studentStorage, 'users/studentActive/profile/avatar.png'), smallPng, {
        contentType: 'image/png',
      })
    )
    await assertSucceeds(
      getBytes(ref(studentStorage, 'users/studentActive/profile/avatar.png'))
    )

    // Non-owner active user blocked from reading, overwriting, or deleting private file (F-06)
    await assertFails(getBytes(ref(leaderStorage, 'users/studentActive/profile/avatar.png')))
    await assertFails(
      uploadBytes(ref(leaderStorage, 'users/studentActive/profile/avatar.png'), smallPng, {
        contentType: 'image/png',
      })
    )
    await assertFails(deleteObject(ref(leaderStorage, 'users/studentActive/profile/avatar.png')))

    // Admin can read private profile upload
    await assertSucceeds(getBytes(ref(adminStorage, 'users/studentActive/profile/avatar.png')))

    // Unauthenticated & non-active accounts blocked
    await assertFails(getBytes(ref(guestStorage, 'users/studentActive/profile/avatar.png')))
    await assertFails(
      uploadBytes(ref(guestStorage, 'users/studentActive/profile/avatar.png'), smallPng, {
        contentType: 'image/png',
      })
    )
    for (const [uid, st] of [
      ['studentPending', pendingStorage],
      ['studentSuspended', suspendedStorage],
      ['studentInactive', inactiveStorage],
      ['studentRejected', rejectedStorage],
    ]) {
      await assertFails(
        uploadBytes(ref(st, `users/${uid}/profile/avatar.png`), smallPng, {
          contentType: 'image/png',
        })
      )
    }

    // Size > 2MB & invalid MIME rejected
    await assertFails(
      uploadBytes(ref(studentStorage, 'users/studentActive/profile/big.png'), oversizedPng, {
        contentType: 'image/png',
      })
    )
    await assertFails(
      uploadBytes(ref(studentStorage, 'users/studentActive/profile/bad.txt'), smallPng, {
        contentType: 'text/plain',
      })
    )

    // Owner delete succeeds
    await assertSucceeds(deleteObject(ref(studentStorage, 'users/studentActive/profile/avatar.png')))
  }, 15000)
})
