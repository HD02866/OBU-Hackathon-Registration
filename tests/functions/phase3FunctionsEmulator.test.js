// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getAdminServices } from '../../functions/firebaseAdmin.js'
import {
  handleManageGroup,
  handleManageGroupMembership,
  handlePublishGroupAssignments,
  handleSaveAssignmentDrafts,
} from '../../functions/phase2Handlers.js'
import {
  handleCreateOrGetConversation,
  handleLeaderUpdateGroupInfo,
  handleManageAnnouncement,
  handleManageProject,
  handleManageQuestion,
  handleMarkNotificationsRead,
  handleReplyQuestion,
  handleSendChatMessage,
  handleSendNotificationBroadcast,
  handleSubmitQuestion,
  handleUpdateOwnStudentProfile,
} from '../../functions/phase3Handlers.js'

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
    clearCollection('assignmentDrafts'),
    clearCollection('publishedGroups'),
    clearCollection('announcements'),
    clearCollection('notifications'),
    clearCollection('conversations'),
    clearCollection('messages'),
    clearCollection('questions'),
    clearCollection('projects'),
    clearCollection('activities'),
    clearCollection('auditLogs'),
  ])
}

async function seedUser({ email, fullName, username, studentId, role, accountStatus = 'active' }) {
  const user = await auth.createUser({ email, password: 'Password123!', displayName: fullName })
  await auth.setCustomUserClaims(user.uid, { role, accountStatus })
  await db.collection('users').doc(user.uid).set({
    uid: user.uid,
    fullName,
    studentId,
    studentIdUpper: studentId,
    department: 'Computer Science',
    academicYear: '3rd Year',
    email,
    emailLower: email,
    username,
    usernameLower: username,
    role,
    accountStatus,
    bio: '',
    skills: [],
    interests: [],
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

describe('Phase 3 Cloud Functions Emulator Tests', () => {
  it('enforces announcement targeting & leader scope, and auto-generates group announcements/chats on publish', async () => {
    const admin = await seedUser({
      email: 'admin@obu.edu.et',
      fullName: 'Admin',
      username: 'admin1',
      studentId: 'ADMIN-1',
      role: 'admin',
    })
    const l1 = await seedUser({
      email: 'l1@obu.edu.et',
      fullName: 'Leader One',
      username: 'lead1',
      studentId: 'OBU/2021/CS/001',
      role: 'leader',
    })
    const l2 = await seedUser({
      email: 'l2@obu.edu.et',
      fullName: 'Leader Two',
      username: 'lead2',
      studentId: 'OBU/2021/CS/002',
      role: 'leader',
    })
    const s1 = await seedUser({
      email: 's1@obu.edu.et',
      fullName: 'Student One',
      username: 'stud1',
      studentId: 'OBU/2023/CS/001',
      role: 'student',
    })

    const g1 = await handleManageGroup(
      caller(
        { uid: admin.uid, role: 'admin' },
        {
          action: 'create',
          name: 'Cloud Squad',
          description: 'Building cloud apps.',
          track: 'Web & Cloud Engineering',
          capacity: 5,
          leaderUid: l1.uid,
        }
      ),
      { auth, db }
    )
    const g2 = await handleManageGroup(
      caller(
        { uid: admin.uid, role: 'admin' },
        {
          action: 'create',
          name: 'AI Squad',
          description: 'Applied AI track.',
          track: 'AI & Data Science',
          capacity: 5,
          leaderUid: l2.uid,
        }
      ),
      { auth, db }
    )

    // Leader cannot publish global community announcements or target another group
    await expect(
      handleManageAnnouncement(
        caller(
          { uid: l1.uid, role: 'leader' },
          {
            action: 'create',
            title: 'Global Hack Attempt',
            body: 'Trying to publish to everyone.',
            category: 'General Announcement',
            scope: 'community',
            publishImmediately: true,
          }
        ),
        { auth, db }
      )
    ).rejects.toThrow(/cannot publish community-wide/i)

    await expect(
      handleManageAnnouncement(
        caller(
          { uid: l1.uid, role: 'leader' },
          {
            action: 'create',
            title: 'Wrong Group Target',
            body: 'Targeting another leader group.',
            category: 'Group Announcement',
            scope: 'groups',
            targetGroupIds: [g2.groupId],
            publishImmediately: true,
          }
        ),
        { auth, db }
      )
    ).rejects.toThrow(/own assigned group/i)

    // Leader publishes to their own group g1
    const leaderAnn = await handleManageAnnouncement(
      caller(
        { uid: l1.uid, role: 'leader' },
        {
          action: 'create',
          title: 'Kickoff Meeting',
          body: 'First sync on Friday at 3 PM.',
          category: 'Group Announcement',
          scope: 'groups',
          targetGroupIds: [g1.groupId],
          publishImmediately: true,
        }
      ),
      { auth, db }
    )
    expect(leaderAnn.status).toBe('published')

    // Admin assigns s1 -> g1 and publishes assignments -> auto announcement + notification + group chat created
    await handleSaveAssignmentDrafts(
      caller(
        { uid: admin.uid, role: 'admin' },
        { drafts: [{ studentUid: s1.uid, groupId: g1.groupId }] }
      ),
      { auth, db }
    )
    await handlePublishGroupAssignments(caller({ uid: admin.uid, role: 'admin' }), { auth, db })

    const autoAnns = await db
      .collection('announcements')
      .where('isAutoGenerated', '==', true)
      .where('targetGroupIds', 'array-contains', g1.groupId)
      .get()
    expect(autoAnns.size).toBe(1)

    const notifs = await db
      .collection('notifications')
      .where('recipientUid', '==', s1.uid)
      .where('type', '==', 'group_assignment')
      .get()
    expect(notifs.size).toBe(1)

    const groupConv = (await db.collection('conversations').doc(`group_${g1.groupId}`).get()).data()
    expect(groupConv.participantIds).toContain(s1.uid)
    expect(groupConv.participantIds).toContain(l1.uid)
  })

  it('enforces messaging participant checks, revokes removed group members, and maintains notification privacy', async () => {
    const admin = await seedUser({
      email: 'admin@obu.edu.et',
      fullName: 'Admin',
      username: 'admin1',
      studentId: 'ADMIN-1',
      role: 'admin',
    })
    const s1 = await seedUser({
      email: 's1@obu.edu.et',
      fullName: 'Student One',
      username: 'stud1',
      studentId: 'OBU/2023/CS/001',
      role: 'student',
    })
    const s2 = await seedUser({
      email: 's2@obu.edu.et',
      fullName: 'Student Two',
      username: 'stud2',
      studentId: 'OBU/2023/CS/002',
      role: 'student',
    })
    const outsider = await seedUser({
      email: 's3@obu.edu.et',
      fullName: 'Outsider',
      username: 'stud3',
      studentId: 'OBU/2023/CS/003',
      role: 'student',
    })

    // Direct private conversation between s1 and s2
    const direct = await handleCreateOrGetConversation(
      caller({ uid: s1.uid, role: 'student' }, { type: 'direct', targetUid: s2.uid }),
      { auth, db }
    )

    await handleSendChatMessage(
      caller({ uid: s1.uid, role: 'student' }, { conversationId: direct.conversationId, body: 'Hi S2!' }),
      { auth, db }
    )

    // Outsider cannot send into private conversation
    await expect(
      handleSendChatMessage(
        caller(
          { uid: outsider.uid, role: 'student' },
          { conversationId: direct.conversationId, body: 'Intruding' }
        ),
        { auth, db }
      )
    ).rejects.toThrow(/not a participant/i)

    // Group chat removes member access after removal from group
    const grp = await handleManageGroup(
      caller(
        { uid: admin.uid, role: 'admin' },
        {
          action: 'create',
          name: 'Sys Squad',
          description: 'Systems engineering.',
          track: 'Systems & Cybersecurity',
          capacity: 5,
          leaderUid: null,
        }
      ),
      { auth, db }
    )
    await handleManageGroupMembership(
      caller(
        { uid: admin.uid, role: 'admin' },
        { action: 'assign', studentUid: s1.uid, targetGroupId: grp.groupId }
      ),
      { auth, db }
    )

    const grpConv = await handleCreateOrGetConversation(
      caller({ uid: s1.uid, role: 'student' }, { type: 'group', groupId: grp.groupId }),
      { auth, db }
    )
    await handleSendChatMessage(
      caller({ uid: s1.uid, role: 'student' }, { conversationId: grpConv.conversationId, body: 'Hello team' }),
      { auth, db }
    )

    await handleManageGroupMembership(
      caller(
        { uid: admin.uid, role: 'admin' },
        { action: 'remove', studentUid: s1.uid, sourceGroupId: grp.groupId }
      ),
      { auth, db }
    )
    await expect(
      handleSendChatMessage(
        caller(
          { uid: s1.uid, role: 'student' },
          { conversationId: grpConv.conversationId, body: 'After removal' }
        ),
        { auth, db }
      )
    ).rejects.toThrow(/not a participant|active membership/i)

    // Notification mark-read blocks modifying another user's notification
    await handleSendNotificationBroadcast(
      caller(
        { uid: admin.uid, role: 'admin' },
        { title: 'Check-in', body: 'Weekly sync tonight.' }
      ),
      { auth, db }
    )
    const s2Notifs = await db
      .collection('notifications')
      .where('recipientUid', '==', s2.uid)
      .get()
    expect(s2Notifs.size).toBeGreaterThanOrEqual(1)

    await expect(
      handleMarkNotificationsRead(
        caller({ uid: s1.uid, role: 'student' }, { notificationId: s2Notifs.docs[0].id }),
        { auth, db }
      )
    ).rejects.toThrow(/another user/i)
  })

  it('enforces question ownership/assignment, project invites/tasks, and safe self-profile updates', async () => {
    const admin = await seedUser({
      email: 'admin@obu.edu.et',
      fullName: 'Admin',
      username: 'admin1',
      studentId: 'ADMIN-1',
      role: 'admin',
    })
    const l1 = await seedUser({
      email: 'l1@obu.edu.et',
      fullName: 'Leader One',
      username: 'lead1',
      studentId: 'OBU/2021/CS/001',
      role: 'leader',
    })
    const l2 = await seedUser({
      email: 'l2@obu.edu.et',
      fullName: 'Leader Two',
      username: 'lead2',
      studentId: 'OBU/2021/CS/002',
      role: 'leader',
    })
    const s1 = await seedUser({
      email: 's1@obu.edu.et',
      fullName: 'Student One',
      username: 'stud1',
      studentId: 'OBU/2023/CS/001',
      role: 'student',
    })

    // Question submission -> Admin assigns l1 -> l2 rejected -> l1 replies -> Admin resolves -> s1 reopens
    const q = await handleSubmitQuestion(
      caller(
        { uid: s1.uid, role: 'student' },
        {
          title: 'Need deployment guidance',
          category: 'Technical Question',
          description: 'How do we configure Vite environment keys safely?',
        }
      ),
      { auth, db }
    )

    await expect(
      handleManageQuestion(
        caller({ uid: l1.uid, role: 'leader' }, { action: 'status', questionId: q.questionId, status: 'Resolved' }),
        { auth, db }
      )
    ).rejects.toThrow(/administrator/i)

    await handleManageQuestion(
      caller({ uid: admin.uid, role: 'admin' }, { action: 'assign', questionId: q.questionId, leaderUid: l1.uid }),
      { auth, db }
    )

    await expect(
      handleReplyQuestion(
        caller({ uid: l2.uid, role: 'leader' }, { questionId: q.questionId, body: 'Unassigned reply' }),
        { auth, db }
      )
    ).rejects.toThrow(/not authorized/i)

    await handleReplyQuestion(
      caller({ uid: l1.uid, role: 'leader' }, { questionId: q.questionId, body: 'Use .env.local and never commit secrets.' }),
      { auth, db }
    )
    await handleManageQuestion(
      caller({ uid: admin.uid, role: 'admin' }, { action: 'status', questionId: q.questionId, status: 'Resolved' }),
      { auth, db }
    )
    await handleManageQuestion(
      caller({ uid: s1.uid, role: 'student' }, { action: 'reopen', questionId: q.questionId }),
      { auth, db }
    )
    expect((await db.collection('questions').doc(q.questionId).get()).data().status).toBe('Reopened')

    // Project creation -> invite -> accept -> assign task -> notifications
    const proj = await handleManageProject(
      caller(
        { uid: l1.uid, role: 'leader' },
        {
          action: 'create',
          title: 'Campus Scheduler',
          description: 'Shared timetable helper for CS students.',
          track: 'Web & Cloud Engineering',
        }
      ),
      { auth, db }
    )
    await handleManageProject(
      caller({ uid: l1.uid, role: 'leader' }, { action: 'invite', projectId: proj.projectId, targetUid: s1.uid }),
      { auth, db }
    )
    await handleManageProject(
      caller({ uid: s1.uid, role: 'student' }, { action: 'respond_invite', projectId: proj.projectId, accept: true }),
      { auth, db }
    )
    await handleManageProject(
      caller(
        { uid: l1.uid, role: 'leader' },
        { action: 'add_task', projectId: proj.projectId, title: 'Build UI card', assigneeUid: s1.uid, dueDate: '2026-12-20' }
      ),
      { auth, db }
    )

    const taskNotifs = await db
      .collection('notifications')
      .where('recipientUid', '==', s1.uid)
      .where('type', '==', 'task_assignment')
      .get()
    expect(taskNotifs.size).toBe(1)

    // Profile update updates permitted fields without changing role, status, or studentId
    await handleUpdateOwnStudentProfile(
      caller(
        { uid: s1.uid, role: 'student' },
        {
          fullName: 'Student One Updated',
          department: 'Software Engineering',
          academicYear: '4th Year',
          bio: 'Full-stack learner',
          skills: 'React, Node.js',
          interests: 'Cloud, Security',
          role: 'admin',
          studentId: 'HACKED-ID',
        }
      ),
      { auth, db }
    )
    const s1Doc = (await db.collection('users').doc(s1.uid).get()).data()
    expect(s1Doc.fullName).toBe('Student One Updated')
    expect(s1Doc.skills).toEqual(['React', 'Node.js'])
    expect(s1Doc.role).toBe('student')
    expect(s1Doc.studentId).toBe('OBU/2023/CS/001')
  })

  it('enforces R-01 project invitation authorization across admin, owner, assigned group leader, cross-leader, and student', async () => {
    const admin = await seedUser({
      email: 'admin@obu.edu.et',
      fullName: 'Admin',
      username: 'admin1',
      studentId: 'ADMIN-1',
      role: 'admin',
    })
    const l1 = await seedUser({
      email: 'l1@obu.edu.et',
      fullName: 'Leader One',
      username: 'lead1',
      studentId: 'OBU/2021/CS/001',
      role: 'leader',
    })
    const l2 = await seedUser({
      email: 'l2@obu.edu.et',
      fullName: 'Leader Two',
      username: 'lead2',
      studentId: 'OBU/2021/CS/002',
      role: 'leader',
    })
    const s1 = await seedUser({
      email: 's1@obu.edu.et',
      fullName: 'Student One',
      username: 'stud1',
      studentId: 'OBU/2023/CS/001',
      role: 'student',
    })
    const s2 = await seedUser({
      email: 's2@obu.edu.et',
      fullName: 'Student Two',
      username: 'stud2',
      studentId: 'OBU/2023/CS/002',
      role: 'student',
    })
    const s3 = await seedUser({
      email: 's3@obu.edu.et',
      fullName: 'Student Three',
      username: 'stud3',
      studentId: 'OBU/2023/CS/003',
      role: 'student',
    })

    const g1 = await handleManageGroup(
      caller(
        { uid: admin.uid, role: 'admin' },
        {
          action: 'create',
          name: 'Alpha Group',
          description: 'Alpha engineering squad.',
          track: 'Web & Cloud Engineering',
          capacity: 5,
          leaderUid: l1.uid,
        }
      ),
      { auth, db }
    )
    const g2 = await handleManageGroup(
      caller(
        { uid: admin.uid, role: 'admin' },
        {
          action: 'create',
          name: 'Beta Group',
          description: 'Beta data squad.',
          track: 'AI & Data Science',
          capacity: 5,
          leaderUid: l2.uid,
        }
      ),
      { auth, db }
    )

    await handleManageGroupMembership(
      caller(
        { uid: admin.uid, role: 'admin' },
        { action: 'assign', studentUid: s1.uid, targetGroupId: g1.groupId }
      ),
      { auth, db }
    )

    // Student s1 creates a project in g1, and a standalone personal project with no groupId
    const groupProj = await handleManageProject(
      caller(
        { uid: s1.uid, role: 'student' },
        {
          action: 'create',
          title: 'Alpha Portal',
          description: 'Portal for group Alpha members.',
          track: 'Web & Cloud Engineering',
          groupId: g1.groupId,
        }
      ),
      { auth, db }
    )
    const personalProj = await handleManageProject(
      caller(
        { uid: s1.uid, role: 'student' },
        {
          action: 'create',
          title: 'Personal Study App',
          description: 'Independent flashcard study project.',
          track: 'AI & Data Science',
        }
      ),
      { auth, db }
    )
    const g2Proj = await handleManageProject(
      caller(
        { uid: l2.uid, role: 'leader' },
        {
          action: 'create',
          title: 'Beta Analytics',
          description: 'Analytics project for Beta.',
          track: 'AI & Data Science',
          groupId: g2.groupId,
        }
      ),
      { auth, db }
    )

    // 1. Assigned Group Leader l1 CAN invite to student-owned project in g1
    await handleManageProject(
      caller(
        { uid: l1.uid, role: 'leader' },
        { action: 'invite', projectId: groupProj.projectId, targetUid: s2.uid }
      ),
      { auth, db }
    )
    expect((await db.collection('projects').doc(groupProj.projectId).get()).data().invitedUids).toContain(
      s2.uid
    )

    // 2. Cross-leader l2 CANNOT invite to l1/g1's project, and l1 CANNOT invite to g2's project
    await expect(
      handleManageProject(
        caller(
          { uid: l2.uid, role: 'leader' },
          { action: 'invite', projectId: groupProj.projectId, targetUid: s3.uid }
        ),
        { auth, db }
      )
    ).rejects.toThrow(/project owners, the assigned group leader, or administrators/i)

    await expect(
      handleManageProject(
        caller(
          { uid: l1.uid, role: 'leader' },
          { action: 'invite', projectId: g2Proj.projectId, targetUid: s2.uid }
        ),
        { auth, db }
      )
    ).rejects.toThrow(/project owners, the assigned group leader, or administrators/i)

    // 3. Leader l1 CANNOT invite to a project without an authorized group relationship (groupId: null)
    await expect(
      handleManageProject(
        caller(
          { uid: l1.uid, role: 'leader' },
          { action: 'invite', projectId: personalProj.projectId, targetUid: s2.uid }
        ),
        { auth, db }
      )
    ).rejects.toThrow(/project owners, the assigned group leader, or administrators/i)

    // 4. Non-owner student s2 CANNOT perform invitations
    await expect(
      handleManageProject(
        caller(
          { uid: s2.uid, role: 'student' },
          { action: 'invite', projectId: groupProj.projectId, targetUid: s3.uid }
        ),
        { auth, db }
      )
    ).rejects.toThrow(/project owners, the assigned group leader, or administrators/i)

    // 5. Admin retains authorized invitation functionality on any project
    await handleManageProject(
      caller(
        { uid: admin.uid, role: 'admin' },
        { action: 'invite', projectId: personalProj.projectId, targetUid: s3.uid }
      ),
      { auth, db }
    )
    expect(
      (await db.collection('projects').doc(personalProj.projectId).get()).data().invitedUids
    ).toContain(s3.uid)
  }, 15000)

  it('enforces R-04 negative authorization across group info, broadcasts, announcements, questions, and group chats', async () => {
    const admin = await seedUser({
      email: 'admin@obu.edu.et',
      fullName: 'Admin',
      username: 'admin1',
      studentId: 'ADMIN-1',
      role: 'admin',
    })
    const l1 = await seedUser({
      email: 'l1@obu.edu.et',
      fullName: 'Leader One',
      username: 'lead1',
      studentId: 'OBU/2021/CS/001',
      role: 'leader',
    })
    const l2 = await seedUser({
      email: 'l2@obu.edu.et',
      fullName: 'Leader Two',
      username: 'lead2',
      studentId: 'OBU/2021/CS/002',
      role: 'leader',
    })
    const s1 = await seedUser({
      email: 's1@obu.edu.et',
      fullName: 'Student One',
      username: 'stud1',
      studentId: 'OBU/2023/CS/001',
      role: 'student',
    })
    const outsider = await seedUser({
      email: 'outsider@obu.edu.et',
      fullName: 'Student Outsider',
      username: 'outsider1',
      studentId: 'OBU/2023/CS/099',
      role: 'student',
    })

    const g1 = await handleManageGroup(
      caller(
        { uid: admin.uid, role: 'admin' },
        {
          action: 'create',
          name: 'Gamma Group',
          description: 'Gamma software group.',
          track: 'Web & Cloud Engineering',
          capacity: 5,
          leaderUid: l1.uid,
        }
      ),
      { auth, db }
    )
    await handleManageGroupMembership(
      caller(
        { uid: admin.uid, role: 'admin' },
        { action: 'assign', studentUid: s1.uid, targetGroupId: g1.groupId }
      ),
      { auth, db }
    )

    // Cross-leader and student cannot update g1 group info
    await expect(
      handleLeaderUpdateGroupInfo(
        caller(
          { uid: l2.uid, role: 'leader' },
          { groupId: g1.groupId, description: 'Cross leader edit attempt.', track: 'Web & Cloud Engineering' }
        ),
        { auth, db }
      )
    ).rejects.toThrow(/own active group/i)

    await expect(
      handleLeaderUpdateGroupInfo(
        caller(
          { uid: s1.uid, role: 'student' },
          { groupId: g1.groupId, description: 'Student edit attempt.', track: 'Web & Cloud Engineering' }
        ),
        { auth, db }
      )
    ).rejects.toThrow(/role|permission/i)

    // Student and leader cannot send admin notification broadcasts
    await expect(
      handleSendNotificationBroadcast(
        caller({ uid: s1.uid, role: 'student' }, { title: 'Spam', body: 'Student broadcast attempt.' }),
        { auth, db }
      )
    ).rejects.toThrow(/admin/i)

    await expect(
      handleSendNotificationBroadcast(
        caller({ uid: l1.uid, role: 'leader' }, { title: 'Leader Broadcast', body: 'Unauthorized broadcast.' }),
        { auth, db }
      )
    ).rejects.toThrow(/admin/i)

    // Student cannot manage announcements
    await expect(
      handleManageAnnouncement(
        caller(
          { uid: s1.uid, role: 'student' },
          {
            action: 'create',
            title: 'Student Ann',
            body: 'Should be rejected.',
            category: 'General Announcement',
            scope: 'community',
          }
        ),
        { auth, db }
      )
    ).rejects.toThrow(/role|permission/i)

    // Question authorization: student/leader cannot assign; non-owner student cannot reopen or reply
    const q = await handleSubmitQuestion(
      caller(
        { uid: s1.uid, role: 'student' },
        { title: 'API Keys', category: 'Technical Question', description: 'Where do keys belong?' }
      ),
      { auth, db }
    )
    await expect(
      handleManageQuestion(
        caller({ uid: l1.uid, role: 'leader' }, { action: 'assign', questionId: q.questionId, leaderUid: l1.uid }),
        { auth, db }
      )
    ).rejects.toThrow(/administrator/i)

    await expect(
      handleManageQuestion(
        caller({ uid: outsider.uid, role: 'student' }, { action: 'reopen', questionId: q.questionId }),
        { auth, db }
      )
    ).rejects.toThrow(/student owner can reopen/i)

    await expect(
      handleReplyQuestion(
        caller({ uid: outsider.uid, role: 'student' }, { questionId: q.questionId, body: 'Unauthorized reply' }),
        { auth, db }
      )
    ).rejects.toThrow(/not authorized/i)

    // Non-member student & cross-leader cannot open g1's group conversation
    await expect(
      handleCreateOrGetConversation(
        caller({ uid: outsider.uid, role: 'student' }, { type: 'group', groupId: g1.groupId }),
        { auth, db }
      )
    ).rejects.toThrow(/active group members and the assigned leader/i)

    await expect(
      handleCreateOrGetConversation(
        caller({ uid: l2.uid, role: 'leader' }, { type: 'group', groupId: g1.groupId }),
        { auth, db }
      )
    ).rejects.toThrow(/active group members and the assigned leader/i)
  }, 15000)

  it('enforces R-07 profilePhotoUrl security across emulator and production validation', async () => {
    const admin = await seedUser({
      email: 'admin@obu.edu.et',
      fullName: 'Admin',
      username: 'admin1',
      studentId: 'ADMIN-1',
      role: 'admin',
    })
    const s1 = await seedUser({
      email: 's1@obu.edu.et',
      fullName: 'Student One',
      username: 'stud1',
      studentId: 'OBU/2023/CS/001',
      role: 'student',
    })

    const ownEmulatorUrl = `http://127.0.0.1:9199/v0/b/obu-hackathon-competition.firebasestorage.app/o/users%2F${s1.uid}%2Fprofile%2Fprobe_avatar.png?alt=media&token=test-token`

    // In emulator mode (FIREBASE_STORAGE_EMULATOR_HOST set), owner's Storage Emulator URL succeeds
    await handleUpdateOwnStudentProfile(
      caller(
        { uid: s1.uid, role: 'student' },
        {
          fullName: 'Student One',
          department: 'Computer Science',
          academicYear: '3rd Year',
          bio: 'With emulator photo',
          profilePhotoUrl: ownEmulatorUrl,
        }
      ),
      { auth, db }
    )
    expect((await db.collection('users').doc(s1.uid).get()).data().profilePhotoUrl).toBe(
      ownEmulatorUrl
    )

    // Arbitrary external HTTPS URL and another user's photo path are rejected
    await expect(
      handleUpdateOwnStudentProfile(
        caller(
          { uid: s1.uid, role: 'student' },
          {
            fullName: 'Student One',
            department: 'Computer Science',
            academicYear: '3rd Year',
            profilePhotoUrl: 'https://evil.com/tracker.png',
          }
        ),
        { auth, db }
      )
    ).rejects.toThrow(/highlighted profile fields/i)

    await expect(
      handleUpdateOwnStudentProfile(
        caller(
          { uid: s1.uid, role: 'student' },
          {
            fullName: 'Student One',
            department: 'Computer Science',
            academicYear: '3rd Year',
            profilePhotoUrl: `http://127.0.0.1:9199/v0/b/obu-hackathon-competition.firebasestorage.app/o/users%2F${admin.uid}%2Fprofile%2Fstolen.png`,
          }
        ),
        { auth, db }
      )
    ).rejects.toThrow(/highlighted profile fields/i)

    // When not running in emulator environment, http:// emulator URLs are rejected
    const prevFnsEmu = process.env.FUNCTIONS_EMULATOR
    const prevStorageEmu = process.env.FIREBASE_STORAGE_EMULATOR_HOST
    delete process.env.FUNCTIONS_EMULATOR
    delete process.env.FIREBASE_STORAGE_EMULATOR_HOST
    try {
      await expect(
        handleUpdateOwnStudentProfile(
          caller(
            { uid: s1.uid, role: 'student' },
            {
              fullName: 'Student One',
              department: 'Computer Science',
              academicYear: '3rd Year',
              profilePhotoUrl: ownEmulatorUrl,
            }
          ),
          { auth, db }
        )
      ).rejects.toThrow(/highlighted profile fields/i)
    } finally {
      if (prevFnsEmu !== undefined) process.env.FUNCTIONS_EMULATOR = prevFnsEmu
      if (prevStorageEmu !== undefined) process.env.FIREBASE_STORAGE_EMULATOR_HOST = prevStorageEmu
    }
  }, 15000)
})
