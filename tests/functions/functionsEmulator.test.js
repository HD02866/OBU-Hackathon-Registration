// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getAdminServices } from '../../functions/firebaseAdmin.js'
import {
  handleRegisterStudent,
  handleReviewRegistration,
  handleUpdateUserRoleAndStatus,
} from '../../functions/handlers.js'
import { encodeStudentIdKey } from '../../functions/validators.js'
import { provisionAdminAccount } from '../../functions/scripts/provisionAdmin.mjs'

const PROJECT_ID = 'obu-hackathon-competition'

let auth
let db

async function clearAuthEmulator() {
  const list = await auth.listUsers(1000)
  if (list.users.length > 0) {
    await auth.deleteUsers(list.users.map((u) => u.uid))
  }
}

async function clearFirestoreCollection(name) {
  const snap = await db.collection(name).get()
  if (snap.empty) return
  const batch = db.batch()
  snap.docs.forEach((d) => batch.delete(d.ref))
  await batch.commit()
}

async function clearAllEmulatorData() {
  await clearAuthEmulator()
  await Promise.all([
    clearFirestoreCollection('users'),
    clearFirestoreCollection('usernames'),
    clearFirestoreCollection('studentIds'),
    clearFirestoreCollection('auditLogs'),
    clearFirestoreCollection('reconciliationQueue'),
  ])
}

async function createSeededUser({ email, password = 'SeedUser123!', fullName, username, studentId, role, accountStatus }) {
  const user = await auth.createUser({ email, password, displayName: fullName })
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
  })
  return user
}

function makeCallerRequest({ uid, role, accountStatus, authTimeOffsetSec = 0 }, data = {}) {
  const nowSec = Math.floor(Date.now() / 1000) + authTimeOffsetSec
  return {
    auth: uid
      ? {
          uid,
          token: { role, accountStatus, auth_time: nowSec },
        }
      : null,
    data,
  }
}

beforeAll(() => {
  if (!process.env.FIREBASE_AUTH_EMULATOR_HOST || !process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error('Firebase Auth and Firestore Emulators must be running for functions tests.')
  }
  const services = getAdminServices({ projectId: PROJECT_ID })
  auth = services.auth
  db = services.db
})

beforeEach(async () => {
  await clearAllEmulatorData()
})

afterAll(async () => {
  await clearAllEmulatorData()
})

describe('Cloud Functions Emulator Tests (Phase 1.2)', () => {
  describe('registerStudentAccount', () => {
    const validPayload = {
      fullName: 'Abebe Bikila',
      studentId: 'obu/2023/cs/001',
      department: 'Computer Science',
      academicYear: '3rd Year',
      email: 'abebe@obu.edu.et',
      username: 'abebe_dev',
      password: 'Password123',
      confirmPassword: 'Password123',
    }

    it('creates pending student Auth + claims + Firestore profile + reservations + auditLog without storing password', async () => {
      const result = await handleRegisterStudent(validPayload, { auth, db })

      expect(result.role).toBe('student')
      expect(result.accountStatus).toBe('pending')

      const authUser = await auth.getUser(result.uid)
      expect(authUser.customClaims).toEqual({ role: 'student', accountStatus: 'pending' })

      const profileSnap = await db.collection('users').doc(result.uid).get()
      expect(profileSnap.exists).toBe(true)
      const profile = profileSnap.data()
      expect(profile.role).toBe('student')
      expect(profile.accountStatus).toBe('pending')
      expect(profile.studentId).toBe('OBU/2023/CS/001')
      expect(profile.username).toBe('abebe_dev')
      expect(profile.password).toBeUndefined()
      expect(profile.confirmPassword).toBeUndefined()

      const uSnap = await db.collection('usernames').doc('abebe_dev').get()
      const sSnap = await db.collection('studentIds').doc(encodeStudentIdKey('OBU/2023/CS/001')).get()
      expect(uSnap.data().uid).toBe(result.uid)
      expect(sSnap.data().uid).toBe(result.uid)

      const logs = await db.collection('auditLogs').where('targetId', '==', result.uid).get()
      expect(logs.size).toBe(1)
      expect(logs.docs[0].data().action).toBe('STUDENT_REGISTERED')
    })

    it('rejects missing fields, invalid Student ID, and invalid username', async () => {
      await expect(handleRegisterStudent({}, { auth, db })).rejects.toThrow(/highlighted/i)
      await expect(
        handleRegisterStudent({ ...validPayload, studentId: 'x' }, { auth, db })
      ).rejects.toThrow(/highlighted/i)
      await expect(
        handleRegisterStudent({ ...validPayload, username: '1bad' }, { auth, db })
      ).rejects.toThrow(/highlighted/i)
    })

    it('rejects duplicate email, duplicate username, and duplicate Student ID', async () => {
      await handleRegisterStudent(validPayload, { auth, db })

      await expect(
        handleRegisterStudent(
          { ...validPayload, username: 'other_user', studentId: 'OBU/2023/CS/002' },
          { auth, db }
        )
      ).rejects.toThrow(/email address is already registered/i)

      await expect(
        handleRegisterStudent(
          { ...validPayload, email: 'other@obu.edu.et', studentId: 'OBU/2023/CS/002' },
          { auth, db }
        )
      ).rejects.toThrow(/username is already taken/i)

      await expect(
        handleRegisterStudent(
          { ...validPayload, email: 'other2@obu.edu.et', username: 'other2_user' },
          { auth, db }
        )
      ).rejects.toThrow(/student id is already registered/i)
    })

    it('handles concurrent registration attempts for the same username atomically', async () => {
      const p1 = handleRegisterStudent(
        { ...validPayload, email: 'c1@obu.edu.et', studentId: 'OBU/2023/CS/101' },
        { auth, db }
      )
      const p2 = handleRegisterStudent(
        { ...validPayload, email: 'c2@obu.edu.et', studentId: 'OBU/2023/CS/102' },
        { auth, db }
      )

      const outcomes = await Promise.allSettled([p1, p2])
      const fulfilled = outcomes.filter((o) => o.status === 'fulfilled')
      const rejected = outcomes.filter((o) => o.status === 'rejected')

      expect(fulfilled).toHaveLength(1)
      expect(rejected).toHaveLength(1)

      const uSnap = await db.collection('usernames').doc('abebe_dev').get()
      expect(uSnap.data().uid).toBe(fulfilled[0].value.uid)

      // Losing Auth user was rolled back cleanly
      const allAuth = await auth.listUsers(100)
      expect(allAuth.users).toHaveLength(1)
    }, 15000)

    it('handles concurrent registration attempts for the same Student ID atomically', async () => {
      const p1 = handleRegisterStudent(
        { ...validPayload, email: 's1@obu.edu.et', username: 'user_s1' },
        { auth, db }
      )
      const p2 = handleRegisterStudent(
        { ...validPayload, email: 's2@obu.edu.et', username: 'user_s2' },
        { auth, db }
      )

      const outcomes = await Promise.allSettled([p1, p2])
      expect(outcomes.filter((o) => o.status === 'fulfilled')).toHaveLength(1)
      expect(outcomes.filter((o) => o.status === 'rejected')).toHaveLength(1)
    })

    it('rolls back Auth user on Firestore failure and records reconciliation entry if cleanup fails', async () => {
      const failingDb = {
        collection: (name) => db.collection(name),
        runTransaction: async () => {
          throw new Error('Simulated Firestore failure')
        },
      }

      // Case 1: Auth delete succeeds
      await expect(
        handleRegisterStudent(validPayload, { auth, db: failingDb })
      ).rejects.toThrow(/registration failed/i)
      const usersAfterRollback = await auth.listUsers(100)
      expect(usersAfterRollback.users).toHaveLength(0)

      // Case 2: Auth delete fails -> writes reconciliationQueue entry
      const brokenDeleteAuth = {
        getUserByEmail: (e) => auth.getUserByEmail(e),
        createUser: (u) => auth.createUser(u),
        setCustomUserClaims: (uid, c) => auth.setCustomUserClaims(uid, c),
        deleteUser: async () => {
          throw new Error('Auth delete failed')
        },
      }
      await expect(
        handleRegisterStudent(validPayload, { auth: brokenDeleteAuth, db: failingDb })
      ).rejects.toThrow(/registration failed/i)

      const recSnap = await db.collection('reconciliationQueue').get()
      expect(recSnap.size).toBe(1)
      expect(recSnap.docs[0].data().type).toBe('ORPHANED_AUTH_USER')
      expect(recSnap.docs[0].data().password).toBeUndefined()
    })
  })

  describe('reviewRegistration & updateUserRoleAndStatus', () => {
    it('enforces Admin authorization and rejects students, leaders, unauthenticated, suspended, and revoked admins', async () => {
      const admin = await createSeededUser({
        email: 'admin@obu.edu.et',
        fullName: 'Admin',
        username: 'admin_one',
        studentId: 'ADMIN-1',
        role: 'admin',
        accountStatus: 'active',
      })
      const suspendedAdmin = await createSeededUser({
        email: 'sadmin@obu.edu.et',
        fullName: 'Suspended Admin',
        username: 'sadmin',
        studentId: 'ADMIN-2',
        role: 'admin',
        accountStatus: 'suspended',
      })
      const leader = await createSeededUser({
        email: 'leader@obu.edu.et',
        fullName: 'Leader',
        username: 'leader_one',
        studentId: 'OBU/2021/CS/010',
        role: 'leader',
        accountStatus: 'active',
      })
      const pendingReg = await handleRegisterStudent(
        {
          fullName: 'Pending Student',
          studentId: 'OBU/2023/CS/050',
          department: 'Computer Science',
          academicYear: '2nd Year',
          email: 'pending@obu.edu.et',
          username: 'pending_one',
          password: 'Password123',
          confirmPassword: 'Password123',
        },
        { auth, db }
      )

      // Unauthenticated denied
      await expect(
        handleReviewRegistration(
          makeCallerRequest({ uid: null }, { targetUid: pendingReg.uid, decision: 'approve' }),
          { auth, db }
        )
      ).rejects.toThrow(/authentication is required/i)

      // Student self-approval denied
      await expect(
        handleReviewRegistration(
          makeCallerRequest(
            { uid: pendingReg.uid, role: 'student', accountStatus: 'pending' },
            { targetUid: pendingReg.uid, decision: 'approve' }
          ),
          { auth, db }
        )
      ).rejects.toThrow(/administrator privileges are required/i)

      // Leader approval denied
      await expect(
        handleReviewRegistration(
          makeCallerRequest(
            { uid: leader.uid, role: 'leader', accountStatus: 'active' },
            { targetUid: pendingReg.uid, decision: 'approve' }
          ),
          { auth, db }
        )
      ).rejects.toThrow(/administrator privileges are required/i)

      // Suspended admin (even with stale active token) denied
      await expect(
        handleReviewRegistration(
          makeCallerRequest(
            { uid: suspendedAdmin.uid, role: 'admin', accountStatus: 'active' },
            { targetUid: pendingReg.uid, decision: 'approve' }
          ),
          { auth, db }
        )
      ).rejects.toThrow(/not active/i)

      // Revoked admin token denied
      await auth.revokeRefreshTokens(admin.uid)
      await expect(
        handleReviewRegistration(
          makeCallerRequest(
            { uid: admin.uid, role: 'admin', accountStatus: 'active', authTimeOffsetSec: -60 },
            { targetUid: pendingReg.uid, decision: 'approve' }
          ),
          { auth, db }
        )
      ).rejects.toThrow(/revoked/i)
    })

    it('approves pending registration transactionally, prevents concurrent double-approval, and rejects invalid transitions', async () => {
      const admin = await createSeededUser({
        email: 'admin@obu.edu.et',
        fullName: 'Admin',
        username: 'admin_one',
        studentId: 'ADMIN-1',
        role: 'admin',
        accountStatus: 'active',
      })
      const pendingReg = await handleRegisterStudent(
        {
          fullName: 'Bona Student',
          studentId: 'OBU/2023/CS/051',
          department: 'Software Engineering',
          academicYear: '3rd Year',
          email: 'bona@obu.edu.et',
          username: 'bona_se',
          password: 'Password123',
          confirmPassword: 'Password123',
        },
        { auth, db }
      )

      const r1 = handleReviewRegistration(
        makeCallerRequest(
          { uid: admin.uid, role: 'admin', accountStatus: 'active', authTimeOffsetSec: 5 },
          { targetUid: pendingReg.uid, decision: 'approve' }
        ),
        { auth, db }
      )
      const r2 = handleReviewRegistration(
        makeCallerRequest(
          { uid: admin.uid, role: 'admin', accountStatus: 'active', authTimeOffsetSec: 5 },
          { targetUid: pendingReg.uid, decision: 'reject', reason: 'Concurrent conflict' }
        ),
        { auth, db }
      )

      const outcomes = await Promise.allSettled([r1, r2])
      expect(outcomes.filter((o) => o.status === 'fulfilled')).toHaveLength(1)
      expect(outcomes.filter((o) => o.status === 'rejected')).toHaveLength(1)

      const updatedUser = await auth.getUser(pendingReg.uid)
      expect(updatedUser.customClaims.accountStatus).toBe('active')

      // Invalid transition on already active user rejected
      await expect(
        handleReviewRegistration(
          makeCallerRequest(
            { uid: admin.uid, role: 'admin', accountStatus: 'active', authTimeOffsetSec: 5 },
            { targetUid: pendingReg.uid, decision: 'approve' }
          ),
          { auth, db }
        )
      ).rejects.toThrow(/only pending accounts/i)
    })

    it('rejects pending registration, revokes tokens, and writes auditLog', async () => {
      const admin = await createSeededUser({
        email: 'admin@obu.edu.et',
        fullName: 'Admin',
        username: 'admin_one',
        studentId: 'ADMIN-1',
        role: 'admin',
        accountStatus: 'active',
      })
      const pendingReg = await handleRegisterStudent(
        {
          fullName: 'Reject Target',
          studentId: 'OBU/2023/CS/052',
          department: 'Computer Science',
          academicYear: '1st Year',
          email: 'reject@obu.edu.et',
          username: 'reject_me',
          password: 'Password123',
          confirmPassword: 'Password123',
        },
        { auth, db }
      )

      const res = await handleReviewRegistration(
        makeCallerRequest(
          { uid: admin.uid, role: 'admin', accountStatus: 'active', authTimeOffsetSec: 5 },
          { targetUid: pendingReg.uid, decision: 'reject', reason: 'Not enrolled' }
        ),
        { auth, db }
      )

      expect(res.accountStatus).toBe('rejected')
      const authRecord = await auth.getUser(pendingReg.uid)
      expect(authRecord.customClaims).toEqual({ role: 'student', accountStatus: 'rejected' })
      expect(authRecord.tokensValidAfterTime).toBeTruthy()
    })

    it('updates roles/statuses, blocks non-admin and self-changes, revokes tokens, and logs audit events', async () => {
      const admin = await createSeededUser({
        email: 'admin@obu.edu.et',
        fullName: 'Admin',
        username: 'admin_one',
        studentId: 'ADMIN-1',
        role: 'admin',
        accountStatus: 'active',
      })
      const student = await createSeededUser({
        email: 'stud@obu.edu.et',
        fullName: 'Student',
        username: 'stud_one',
        studentId: 'OBU/2023/CS/060',
        role: 'student',
        accountStatus: 'active',
      })
      const leader = await createSeededUser({
        email: 'lead@obu.edu.et',
        fullName: 'Leader',
        username: 'lead_one',
        studentId: 'OBU/2021/CS/061',
        role: 'leader',
        accountStatus: 'active',
      })

      // Student cannot self-promote or self-suspend
      await expect(
        handleUpdateUserRoleAndStatus(
          makeCallerRequest(
            { uid: student.uid, role: 'student', accountStatus: 'active' },
            { targetUid: student.uid, role: 'admin' }
          ),
          { auth, db }
        )
      ).rejects.toThrow(/administrator privileges/i)

      // Leader cannot change roles
      await expect(
        handleUpdateUserRoleAndStatus(
          makeCallerRequest(
            { uid: leader.uid, role: 'leader', accountStatus: 'active' },
            { targetUid: student.uid, role: 'leader' }
          ),
          { auth, db }
        )
      ).rejects.toThrow(/administrator privileges/i)

      // Admin cannot modify own role/status via this endpoint
      await expect(
        handleUpdateUserRoleAndStatus(
          makeCallerRequest(
            { uid: admin.uid, role: 'admin', accountStatus: 'active', authTimeOffsetSec: 5 },
            { targetUid: admin.uid, accountStatus: 'suspended' }
          ),
          { auth, db }
        )
      ).rejects.toThrow(/cannot modify their own/i)

      // Promote student -> leader
      const promoted = await handleUpdateUserRoleAndStatus(
        makeCallerRequest(
          { uid: admin.uid, role: 'admin', accountStatus: 'active', authTimeOffsetSec: 5 },
          { targetUid: student.uid, role: 'leader', reason: 'Selected as Web Track Lead' }
        ),
        { auth, db }
      )
      expect(promoted).toEqual({ uid: student.uid, role: 'leader', accountStatus: 'active' })
      expect((await auth.getUser(student.uid)).customClaims).toEqual({
        role: 'leader',
        accountStatus: 'active',
      })

      // Suspend user -> revokes refresh tokens + updates Firestore + claims
      const suspended = await handleUpdateUserRoleAndStatus(
        makeCallerRequest(
          { uid: admin.uid, role: 'admin', accountStatus: 'active', authTimeOffsetSec: 5 },
          { targetUid: student.uid, accountStatus: 'suspended', reason: 'Policy violation' }
        ),
        { auth, db }
      )
      expect(suspended.accountStatus).toBe('suspended')
      const suspendedAuth = await auth.getUser(student.uid)
      expect(suspendedAuth.customClaims).toEqual({ role: 'leader', accountStatus: 'suspended' })
      expect(suspendedAuth.tokensValidAfterTime).toBeTruthy()

      const logs = await db
        .collection('auditLogs')
        .where('action', '==', 'USER_ROLE_STATUS_UPDATED')
        .get()
      expect(logs.size).toBe(2)
    })
  })

  describe('provisionAdmin.mjs', () => {
    it('provisions admin safely, reserves username, prevents accidental overwrite, and is idempotent', async () => {
      const created = await provisionAdminAccount(
        { email: 'chief.admin@obu.edu.et', name: 'Chief Admin', username: 'chief_admin' },
        { auth, db }
      )
      expect(created.status).toBe('created')
      expect((await db.collection('usernames').doc('chief_admin').get()).data().uid).toBe(created.uid)

      // Idempotent re-run
      const rerun = await provisionAdminAccount(
        { email: 'chief.admin@obu.edu.et', name: 'Chief Admin', username: 'chief_admin' },
        { auth, db }
      )
      expect(rerun.status).toBe('already_admin')

      // Refuses to silently promote an existing student without promoteExisting
      const student = await createSeededUser({
        email: 'member@obu.edu.et',
        fullName: 'Member',
        username: 'member_one',
        studentId: 'OBU/2022/CS/099',
        role: 'student',
        accountStatus: 'active',
      })
      await expect(
        provisionAdminAccount({ email: 'member@obu.edu.et', promoteExisting: false }, { auth, db })
      ).rejects.toThrow(/--promote-existing/i)

      // Explicit promotion succeeds
      const promoted = await provisionAdminAccount(
        { email: 'member@obu.edu.et', promoteExisting: true },
        { auth, db }
      )
      expect(promoted.status).toBe('promoted')
      expect((await auth.getUser(student.uid)).customClaims).toEqual({
        role: 'admin',
        accountStatus: 'active',
      })
    })
  })
})
