// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getAdminServices } from '../../functions/firebaseAdmin.js'
import { handleUpdateUserRoleAndStatus } from '../../functions/handlers.js'
import {
  handleAdminUpdateStudentProfile,
  handleManageGroup,
  handleManageGroupMembership,
  handlePublishGroupAssignments,
  handleSaveAssignmentDrafts,
  handleSubmitLeaderPreferences,
  handleUpdatePreferenceConfig,
  handleUpsertLeaderProfile,
} from '../../functions/phase2Handlers.js'

const PROJECT_ID = 'obu-hackathon-competition'

let auth
let db

async function clearAuthEmulator() {
  const list = await auth.listUsers(1000)
  if (list.users.length > 0) {
    await auth.deleteUsers(list.users.map((u) => u.uid))
  }
}

async function clearCollection(name) {
  const snap = await db.collection(name).get()
  if (snap.empty) return
  const batch = db.batch()
  snap.docs.forEach((d) => batch.delete(d.ref))
  await batch.commit()
}

async function clearAll() {
  await clearAuthEmulator()
  await Promise.all([
    clearCollection('users'),
    clearCollection('leaderProfiles'),
    clearCollection('groups'),
    clearCollection('groupMemberships'),
    clearCollection('membershipHistory'),
    clearCollection('preferenceConfig'),
    clearCollection('leaderPreferences'),
    clearCollection('assignmentDrafts'),
    clearCollection('publishedGroups'),
    clearCollection('auditLogs'),
  ])
}

async function seedUser({
  email,
  fullName,
  username,
  studentId,
  role,
  accountStatus = 'active',
  department = 'Computer Science',
  academicYear = '3rd Year',
}) {
  const user = await auth.createUser({ email, password: 'Password123!', displayName: fullName })
  await auth.setCustomUserClaims(user.uid, { role, accountStatus })
  await db.collection('users').doc(user.uid).set({
    uid: user.uid,
    fullName,
    studentId,
    studentIdUpper: studentId,
    department,
    academicYear,
    email,
    emailLower: email,
    username,
    usernameLower: username,
    role,
    accountStatus,
    bio: '',
    profilePhotoUrl: '',
    groupIds: [],
    managedGroupIds: [],
  })
  return user
}

function caller({ uid, role, accountStatus = 'active' }, data = {}) {
  return {
    auth: {
      uid,
      token: { role, accountStatus, auth_time: Math.floor(Date.now() / 1000) + 5 },
    },
    data,
  }
}

beforeAll(() => {
  if (!process.env.FIREBASE_AUTH_EMULATOR_HOST || !process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error('Auth and Firestore Emulators must be running.')
  }
  const services = getAdminServices({ projectId: PROJECT_ID })
  auth = services.auth
  db = services.db
})

beforeEach(async () => {
  await clearAll()
})

afterAll(async () => {
  await clearAll()
})

describe('Phase 2 Cloud Functions Emulator Tests', () => {
  it('allows admin to update permitted student academic/profile fields and blocks non-admins', async () => {
    const admin = await seedUser({
      email: 'admin@obu.edu.et',
      fullName: 'Admin',
      username: 'admin1',
      studentId: 'ADMIN-1',
      role: 'admin',
    })
    const student = await seedUser({
      email: 'stud@obu.edu.et',
      fullName: 'Old Name',
      username: 'stud1',
      studentId: 'OBU/2022/CS/010',
      role: 'student',
    })

    await expect(
      handleAdminUpdateStudentProfile(
        caller(
          { uid: student.uid, role: 'student' },
          { targetUid: student.uid, fullName: 'Self Hack', department: 'Computer Science', academicYear: '4th Year' }
        ),
        { auth, db }
      )
    ).rejects.toThrow(/administrator/i)

    await handleAdminUpdateStudentProfile(
      caller(
        { uid: admin.uid, role: 'admin' },
        {
          targetUid: student.uid,
          fullName: 'Updated Student Name',
          department: 'Software Engineering',
          academicYear: '4th Year',
          bio: 'Backend developer',
        }
      ),
      { auth, db }
    )

    const updated = (await db.collection('users').doc(student.uid).get()).data()
    expect(updated.fullName).toBe('Updated Student Name')
    expect(updated.department).toBe('Software Engineering')
    expect(updated.studentId).toBe('OBU/2022/CS/010')
    expect(updated.email).toBe('stud@obu.edu.et')
  })

  it('manages leader profiles, enforces 1-leader-per-group, protects demotion, and preserves membership history', async () => {
    const admin = await seedUser({
      email: 'admin@obu.edu.et',
      fullName: 'Admin',
      username: 'admin1',
      studentId: 'ADMIN-1',
      role: 'admin',
    })
    const leader = await seedUser({
      email: 'lead@obu.edu.et',
      fullName: 'Leader One',
      username: 'lead1',
      studentId: 'OBU/2021/CS/001',
      role: 'leader',
    })
    const s1 = await seedUser({
      email: 's1@obu.edu.et',
      fullName: 'Student One',
      username: 'stud_one',
      studentId: 'OBU/2023/CS/001',
      role: 'student',
    })
    const s2 = await seedUser({
      email: 's2@obu.edu.et',
      fullName: 'Student Two',
      username: 'stud_two',
      studentId: 'OBU/2023/CS/002',
      role: 'student',
    })

    await handleUpsertLeaderProfile(
      caller(
        { uid: admin.uid, role: 'admin' },
        {
          targetUid: leader.uid,
          introduction: 'Senior CS mentor focused on cloud systems.',
          skills: 'Node.js, React, Firebase',
          experience: '2 years building web apps',
          groupDescription: 'Build community software together.',
          capacity: 1,
          isAvailableForPreference: true,
        }
      ),
      { auth, db }
    )

    const grp1 = await handleManageGroup(
      caller(
        { uid: admin.uid, role: 'admin' },
        {
          action: 'create',
          name: 'Cloud Builders',
          description: 'Cloud engineering and backend systems.',
          track: 'Web & Cloud Engineering',
          capacity: 1,
          leaderUid: leader.uid,
        }
      ),
      { auth, db }
    )

    const grp2 = await handleManageGroup(
      caller(
        { uid: admin.uid, role: 'admin' },
        {
          action: 'create',
          name: 'AI Builders',
          description: 'Machine learning study group.',
          track: 'AI & Data Science',
          capacity: 5,
          leaderUid: null,
        }
      ),
      { auth, db }
    )

    // Cannot assign same leader to second active group
    await expect(
      handleManageGroup(
        caller(
          { uid: admin.uid, role: 'admin' },
          {
            action: 'update',
            groupId: grp2.groupId,
            name: 'AI Builders',
            description: 'Machine learning study group.',
            track: 'AI & Data Science',
            capacity: 5,
            leaderUid: leader.uid,
          }
        ),
        { auth, db }
      )
    ).rejects.toThrow(/already assigned/i)

    // Cannot demote leader while actively assigned to grp1
    await expect(
      handleUpdateUserRoleAndStatus(
        caller({ uid: admin.uid, role: 'admin' }, { targetUid: leader.uid, role: 'student' }),
        { auth, db }
      )
    ).rejects.toThrow(/unassign this leader/i)

    // Assign s1 (capacity 1)
    await handleManageGroupMembership(
      caller(
        { uid: admin.uid, role: 'admin' },
        { action: 'assign', studentUid: s1.uid, targetGroupId: grp1.groupId }
      ),
      { auth, db }
    )

    // Capacity limit blocks s2 without override
    await expect(
      handleManageGroupMembership(
        caller(
          { uid: admin.uid, role: 'admin' },
          { action: 'assign', studentUid: s2.uid, targetGroupId: grp1.groupId }
        ),
        { auth, db }
      )
    ).rejects.toThrow(/capacity/i)

    // Capacity override allows s2
    await handleManageGroupMembership(
      caller(
        { uid: admin.uid, role: 'admin' },
        {
          action: 'assign',
          studentUid: s2.uid,
          targetGroupId: grp1.groupId,
          allowCapacityOverride: true,
        }
      ),
      { auth, db }
    )

    // Transfer s1 -> grp2 preserves historical membership record
    await handleManageGroupMembership(
      caller(
        { uid: admin.uid, role: 'admin' },
        {
          action: 'transfer',
          studentUid: s1.uid,
          sourceGroupId: grp1.groupId,
          targetGroupId: grp2.groupId,
        }
      ),
      { auth, db }
    )

    const oldMem = (
      await db.collection('groupMemberships').doc(`${grp1.groupId}_${s1.uid}`).get()
    ).data()
    expect(oldMem.status).toBe('transferred')
    expect(oldMem.transferredToGroupId).toBe(grp2.groupId)

    const historySnap = await db
      .collection('membershipHistory')
      .where('studentUid', '==', s1.uid)
      .get()
    expect(historySnap.size).toBe(2)

    // C-03: Assigning an already-assigned student (s1 in grp2) to another group (grp1) is blocked
    await expect(
      handleManageGroupMembership(
        caller(
          { uid: admin.uid, role: 'admin' },
          { action: 'assign', studentUid: s1.uid, targetGroupId: grp1.groupId, allowCapacityOverride: true }
        ),
        { auth, db }
      )
    ).rejects.toThrow(/already belongs to an active group/i)

    // C-03: Deactivating grp1 frees leader, reconciles active memberships (s2) & student groupIds, and preserves history
    await handleManageGroup(
      caller({ uid: admin.uid, role: 'admin' }, { action: 'deactivate', groupId: grp1.groupId }),
      { auth, db }
    )
    const grp1AfterDeactivate = (await db.collection('groups').doc(grp1.groupId).get()).data()
    expect(grp1AfterDeactivate.status).toBe('inactive')
    expect(grp1AfterDeactivate.memberCount).toBe(0)
    expect((await db.collection('users').doc(leader.uid).get()).data().managedGroupIds).toEqual([])
    expect((await db.collection('users').doc(s2.uid).get()).data().groupIds).toEqual([])
    expect((await db.collection('groupMemberships').doc(`${grp1.groupId}_${s2.uid}`).get()).data().status).toBe('removed')

    const s2History = await db
      .collection('membershipHistory')
      .where('studentUid', '==', s2.uid)
      .get()
    expect(s2History.size).toBe(2) // assign + remove on deactivation
  })

  it('runs the full Leader Preference -> Draft Preview -> Publish workflow without exposing PII', async () => {
    const admin = await seedUser({
      email: 'admin@obu.edu.et',
      fullName: 'Admin',
      username: 'admin1',
      studentId: 'ADMIN-1',
      role: 'admin',
    })
    const l1 = await seedUser({
      email: 'l1@obu.edu.et',
      fullName: 'Leader Alpha',
      username: 'l_alpha',
      studentId: 'OBU/2021/CS/001',
      role: 'leader',
    })
    const l2 = await seedUser({
      email: 'l2@obu.edu.et',
      fullName: 'Leader Beta',
      username: 'l_beta',
      studentId: 'OBU/2021/CS/002',
      role: 'leader',
    })
    const s1 = await seedUser({
      email: 's1@obu.edu.et',
      fullName: 'Student One',
      username: 'stud_one',
      studentId: 'OBU/2023/CS/101',
      role: 'student',
    })
    const s2 = await seedUser({
      email: 's2@obu.edu.et',
      fullName: 'Student Without Pref',
      username: 'stud_two',
      studentId: 'OBU/2023/CS/102',
      role: 'student',
    })

    for (const l of [l1, l2]) {
      await handleUpsertLeaderProfile(
        caller(
          { uid: admin.uid, role: 'admin' },
          {
            targetUid: l.uid,
            introduction: 'Mentoring OBU students in real-world software engineering.',
            skills: 'React, Firebase',
            capacity: 1,
            isAvailableForPreference: true,
          }
        ),
        { auth, db }
      )
    }

    const g1 = await handleManageGroup(
      caller(
        { uid: admin.uid, role: 'admin' },
        {
          action: 'create',
          name: 'Alpha Squad',
          description: 'Web & cloud engineering track.',
          track: 'Web & Cloud Engineering',
          capacity: 1,
          leaderUid: l1.uid,
        }
      ),
      { auth, db }
    )

    // Open preference window with future deadline
    const futureIso = new Date(Date.now() + 60 * 60 * 1000).toISOString()
    await handleUpdatePreferenceConfig(
      caller(
        { uid: admin.uid, role: 'admin' },
        { isOpen: true, deadlineIso: futureIso, publishedLeaderIds: [l1.uid, l2.uid] }
      ),
      { auth, db }
    )

    // Student submits ranked preferences
    await handleSubmitLeaderPreferences(
      caller(
        { uid: s1.uid, role: 'student' },
        { rankedLeaderIds: [l1.uid, l2.uid], notes: 'Excited to build!' }
      ),
      { auth, db }
    )

    // Leaders cannot submit student preferences
    await expect(
      handleSubmitLeaderPreferences(
        caller({ uid: l1.uid, role: 'leader' }, { rankedLeaderIds: [l2.uid] }),
        { auth, db }
      )
    ).rejects.toThrow(/insufficient role/i)

    // Past deadline blocks edits
    const pastIso = new Date(Date.now() - 60 * 1000).toISOString()
    await handleUpdatePreferenceConfig(
      caller(
        { uid: admin.uid, role: 'admin' },
        { isOpen: true, deadlineIso: pastIso, publishedLeaderIds: [l1.uid, l2.uid] }
      ),
      { auth, db }
    )
    await expect(
      handleSubmitLeaderPreferences(
        caller({ uid: s1.uid, role: 'student' }, { rankedLeaderIds: [l2.uid] }),
        { auth, db }
      )
    ).rejects.toThrow(/deadline has passed/i)

    // Save drafts exceeding capacity (2 students -> cap 1) WITHOUT override -> publish fails
    await handleSaveAssignmentDrafts(
      caller(
        { uid: admin.uid, role: 'admin' },
        {
          drafts: [
            { studentUid: s1.uid, groupId: g1.groupId, isCapacityOverride: false },
            { studentUid: s2.uid, groupId: g1.groupId, isCapacityOverride: false },
          ],
        }
      ),
      { auth, db }
    )
    await expect(
      handlePublishGroupAssignments(caller({ uid: admin.uid, role: 'admin' }), { auth, db })
    ).rejects.toThrow(/exceeds capacity/i)

    // Enable capacity override on s2 -> publish succeeds
    await handleSaveAssignmentDrafts(
      caller(
        { uid: admin.uid, role: 'admin' },
        {
          drafts: [{ studentUid: s2.uid, groupId: g1.groupId, isCapacityOverride: true }],
        }
      ),
      { auth, db }
    )

    // Concurrent publish attempts: only one publishes drafts cleanly
    const pubOutcomes = await Promise.allSettled([
      handlePublishGroupAssignments(caller({ uid: admin.uid, role: 'admin' }), { auth, db }),
      handlePublishGroupAssignments(caller({ uid: admin.uid, role: 'admin' }), { auth, db }),
    ])
    const fulfilledPub = pubOutcomes.filter((o) => o.status === 'fulfilled')
    const rejectedPub = pubOutcomes.filter((o) => o.status === 'rejected')
    expect(fulfilledPub).toHaveLength(1)
    expect(rejectedPub).toHaveLength(1)

    const pubRes = fulfilledPub[0].value
    expect(pubRes.publishedGroups).toBe(1)
    expect(pubRes.assignedStudents).toBe(2)

    // C-02: Publishing atomically closes preference window & locks submissions even if re-opened with future deadline
    const configAfterPublish = (await db.collection('preferenceConfig').doc('current').get()).data()
    expect(configAfterPublish.isOpen).toBe(false)
    expect(configAfterPublish.assignmentsPublished).toBe(true)

    await handleUpdatePreferenceConfig(
      caller(
        { uid: admin.uid, role: 'admin' },
        { isOpen: true, deadlineIso: futureIso, publishedLeaderIds: [l1.uid, l2.uid] }
      ),
      { auth, db }
    )
    await expect(
      handleSubmitLeaderPreferences(
        caller({ uid: s1.uid, role: 'student' }, { rankedLeaderIds: [l2.uid] }),
        { auth, db }
      )
    ).rejects.toThrow(/already been published/i)

    // C-01: Editing an already-published group updates group + sanitized publishedGroups without transaction read-after-write failure
    await handleManageGroup(
      caller(
        { uid: admin.uid, role: 'admin' },
        {
          action: 'update',
          groupId: g1.groupId,
          name: 'Alpha Squad Renamed',
          description: 'Updated published group description with new leader.',
          track: 'AI & Data Science',
          capacity: 5,
          leaderUid: l2.uid,
        }
      ),
      { auth, db }
    )

    // Verify sanitized publishedGroups updated cleanly and still has NO PII
    const pubDoc = (await db.collection('publishedGroups').doc(g1.groupId).get()).data()
    expect(pubDoc.name).toBe('Alpha Squad Renamed')
    expect(pubDoc.track).toBe('AI & Data Science')
    expect(pubDoc.leader.uid).toBe(l2.uid)
    expect(pubDoc.memberCount).toBe(2)
    expect(pubDoc.leader.email).toBeUndefined()
    expect(pubDoc.leader.studentId).toBeUndefined()
    for (const member of pubDoc.members) {
      expect(member.studentId).toBeUndefined()
      expect(member.email).toBeUndefined()
      expect(member.rankedLeaderIds).toBeUndefined()
    }
  }, 15000)

  it('prevents concurrent duplicate assignments across two active groups for the same student', async () => {
    const admin = await seedUser({
      email: 'admin@obu.edu.et',
      fullName: 'Admin',
      username: 'admin1',
      studentId: 'ADMIN-1',
      role: 'admin',
    })
    const student = await seedUser({
      email: 'stud@obu.edu.et',
      fullName: 'Solo Student',
      username: 'solo_stud',
      studentId: 'OBU/2023/CS/200',
      role: 'student',
    })

    const g1 = await handleManageGroup(
      caller(
        { uid: admin.uid, role: 'admin' },
        {
          action: 'create',
          name: 'Group One',
          description: 'First active community group.',
          track: 'Web & Cloud Engineering',
          capacity: 5,
          leaderUid: null,
        }
      ),
      { auth, db }
    )
    const g2 = await handleManageGroup(
      caller(
        { uid: admin.uid, role: 'admin' },
        {
          action: 'create',
          name: 'Group Two',
          description: 'Second active community group.',
          track: 'Systems & Cybersecurity',
          capacity: 5,
          leaderUid: null,
        }
      ),
      { auth, db }
    )

    const assignOutcomes = await Promise.allSettled([
      handleManageGroupMembership(
        caller(
          { uid: admin.uid, role: 'admin' },
          { action: 'assign', studentUid: student.uid, targetGroupId: g1.groupId }
        ),
        { auth, db }
      ),
      handleManageGroupMembership(
        caller(
          { uid: admin.uid, role: 'admin' },
          { action: 'assign', studentUid: student.uid, targetGroupId: g2.groupId }
        ),
        { auth, db }
      ),
    ])

    expect(assignOutcomes.filter((o) => o.status === 'fulfilled')).toHaveLength(1)
    expect(assignOutcomes.filter((o) => o.status === 'rejected')).toHaveLength(1)

    const studentDoc = (await db.collection('users').doc(student.uid).get()).data()
    expect(studentDoc.groupIds).toHaveLength(1)
  }, 15000)
})
