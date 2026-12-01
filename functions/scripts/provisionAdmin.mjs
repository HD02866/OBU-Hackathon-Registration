/**
 * Secure Admin Provisioning Script (CLI / Trusted Environment ONLY)
 *
 * Usage:
 *   New Admin account:
 *     node scripts/provisionAdmin.mjs --email admin@obu.edu.et --name "System Admin" --username obu_admin
 *   Promote an existing verified account (explicit opt-in required):
 *     node scripts/provisionAdmin.mjs --email member@obu.edu.et --promote-existing
 *
 * Requirements:
 * - Set GOOGLE_APPLICATION_CREDENTIALS to a service account key JSON (never commit the key),
 *   OR set FIRESTORE_EMULATOR_HOST + FIREBASE_AUTH_EMULATOR_HOST for local emulator use.
 * - Never pass passwords in CLI flags or hardcode credentials in source files.
 */

import crypto from 'node:crypto'
import { initializeApp, applicationDefault } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore, FieldValue } from 'firebase-admin/firestore'
import { encodeStudentIdKey } from '../validators.js'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const USERNAME_RE = /^[a-z][a-z0-9_]{2,23}$/

export function parseProvisionArgs(argv) {
  const args = { promoteExisting: false }
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (token === '--email') args.email = argv[++i]
    else if (token === '--name') args.name = argv[++i]
    else if (token === '--username') args.username = argv[++i]
    else if (token === '--project') args.projectId = argv[++i]
    else if (token === '--promote-existing') args.promoteExisting = true
  }
  return args
}

export function buildAdminUsername(email, explicitUsername) {
  if (explicitUsername) {
    const candidate = explicitUsername.trim().toLowerCase()
    if (!USERNAME_RE.test(candidate)) {
      throw new Error(
        'Invalid --username: must be 3–24 chars, start with a-z, and contain only a-z, 0-9, or _.'
      )
    }
    return candidate
  }
  const localPart = email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '_')
  const prefixed = /^[a-z]/.test(localPart) ? localPart : `adm_${localPart}`
  return prefixed.slice(0, 24).padEnd(3, '_')
}

export async function provisionAdminAccount(
  { email: rawEmail, name: rawName, username: rawUsername, promoteExisting = false },
  { auth, db }
) {
  if (!rawEmail || !EMAIL_RE.test(String(rawEmail).trim().toLowerCase())) {
    throw new Error('A valid --email <admin-email> is required.')
  }

  const email = String(rawEmail).trim().toLowerCase()
  const fullName = String(rawName || 'OBU Tech Builders Admin').trim()
  const desiredUsername = buildAdminUsername(email, rawUsername)

  let userRecord
  let createdNew = false

  try {
    userRecord = await auth.getUserByEmail(email)
  } catch (err) {
    if (err.code !== 'auth/user-not-found') throw err
    const randomBootstrapPassword = crypto.randomBytes(24).toString('base64url') + 'A1!'
    userRecord = await auth.createUser({
      email,
      password: randomBootstrapPassword,
      displayName: fullName,
      emailVerified: true,
    })
    createdNew = true
  }

  const userRef = db.collection('users').doc(userRecord.uid)

  try {
    const outcome = await db.runTransaction(async (tx) => {
      const existingSnap = await tx.get(userRef)

      if (existingSnap.exists) {
        const existingData = existingSnap.data()
        const alreadyAdmin =
          existingData.role === 'admin' && existingData.accountStatus === 'active'

        if (!alreadyAdmin && !promoteExisting) {
          throw new Error(
            `Existing user ${userRecord.uid} has role="${existingData.role}". Pass --promote-existing explicitly to promote.`
          )
        }

        if (alreadyAdmin) {
          return { status: 'already_admin', uid: userRecord.uid, username: existingData.username }
        }

        const now = FieldValue.serverTimestamp()
        tx.update(userRef, {
          role: 'admin',
          accountStatus: 'active',
          approvedAt: existingData.approvedAt ?? now,
          approvedBy: existingData.approvedBy ?? 'CLI_ADMIN_PROVISION',
          updatedAt: now,
        })

        tx.set(db.collection('auditLogs').doc(), {
          actorId: 'CLI_ADMIN_PROVISION',
          actorRole: 'system',
          action: 'ADMIN_PROVISIONED',
          targetType: 'user',
          targetId: userRecord.uid,
          before: { role: existingData.role, accountStatus: existingData.accountStatus },
          after: { role: 'admin', accountStatus: 'active' },
          createdAt: now,
        })

        return { status: 'promoted', uid: userRecord.uid, username: existingData.username }
      }

      // New profile: verify username & staffId reservations atomically
      if (!createdNew && !promoteExisting) {
        throw new Error(
          `Existing Auth user ${userRecord.uid} has no profile. Pass --promote-existing explicitly to provision as admin.`
        )
      }

      const staffId = `ADMIN-${userRecord.uid.slice(0, 8).toUpperCase()}`
      const staffIdKey = encodeStudentIdKey(staffId)
      const usernameRef = db.collection('usernames').doc(desiredUsername)
      const studentIdRef = db.collection('studentIds').doc(staffIdKey)

      const [usernameDoc, studentIdDoc] = await Promise.all([
        tx.get(usernameRef),
        tx.get(studentIdRef),
      ])

      if (usernameDoc.exists && usernameDoc.data()?.uid !== userRecord.uid) {
        throw new Error(`Username "${desiredUsername}" is already reserved by another account.`)
      }
      if (studentIdDoc.exists && studentIdDoc.data()?.uid !== userRecord.uid) {
        throw new Error(`Staff ID "${staffId}" is already reserved by another account.`)
      }

      const now = FieldValue.serverTimestamp()

      tx.set(usernameRef, { uid: userRecord.uid, createdAt: now })
      tx.set(studentIdRef, { uid: userRecord.uid, createdAt: now })
      tx.set(userRef, {
        uid: userRecord.uid,
        fullName,
        studentId: staffId,
        studentIdUpper: staffId,
        department: 'Computer Science',
        academicYear: 'Staff',
        email,
        emailLower: email,
        username: desiredUsername,
        usernameLower: desiredUsername,
        role: 'admin',
        accountStatus: 'active',
        profilePhotoUrl: '',
        bio: 'Platform Administrator',
        groupIds: [],
        managedGroupIds: [],
        approvedAt: now,
        approvedBy: 'CLI_ADMIN_PROVISION',
        rejectedAt: null,
        rejectedBy: null,
        rejectionReason: null,
        createdAt: now,
        updatedAt: now,
      })

      tx.set(db.collection('auditLogs').doc(), {
        actorId: 'CLI_ADMIN_PROVISION',
        actorRole: 'system',
        action: 'ADMIN_PROVISIONED',
        targetType: 'user',
        targetId: userRecord.uid,
        after: { role: 'admin', accountStatus: 'active' },
        createdAt: now,
      })

      return { status: 'created', uid: userRecord.uid, username: desiredUsername }
    })

    await auth.setCustomUserClaims(userRecord.uid, {
      role: 'admin',
      accountStatus: 'active',
    })

    if (outcome.status === 'promoted') {
      await auth.revokeRefreshTokens(userRecord.uid)
    }

    let passwordSetupLink = null
    if (createdNew && !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
      passwordSetupLink = await auth.generatePasswordResetLink(email)
    }

    return {
      ...outcome,
      createdNew,
      passwordSetupLink,
    }
  } catch (err) {
    if (createdNew) {
      try {
        await auth.deleteUser(userRecord.uid)
      } catch (cleanupErr) {
        console.error(
          `[Admin Provision Cleanup Failure] Failed to remove Auth user ${userRecord.uid}: ${cleanupErr?.message}`
        )
      }
    }
    throw err
  }
}

const isDirectExecution =
  process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'))

if (isDirectExecution) {
  const parsed = parseProvisionArgs(process.argv.slice(2))
  const isEmulator = Boolean(
    process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST
  )

  if (!isEmulator && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    console.error(
      'Error: GOOGLE_APPLICATION_CREDENTIALS is required when running outside Firebase Emulators.'
    )
    process.exit(1)
  }

  const appOptions = {}
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    appOptions.credential = applicationDefault()
  }
  if (parsed.projectId || process.env.GCLOUD_PROJECT || process.env.FIREBASE_PROJECT_ID) {
    appOptions.projectId =
      parsed.projectId || process.env.GCLOUD_PROJECT || process.env.FIREBASE_PROJECT_ID
  }

  initializeApp(appOptions)
  const auth = getAuth()
  const db = getFirestore()

  provisionAdminAccount(parsed, { auth, db })
    .then((result) => {
      console.log(
        `[Admin Provision] Status=${result.status} UID=${result.uid} Username=${result.username}`
      )
      if (result.passwordSetupLink) {
        console.log('[Admin Provision] Deliver this one-time password setup link securely:')
        console.log(result.passwordSetupLink)
      }
    })
    .catch((err) => {
      console.error('[Admin Provision] Failed:', err.message)
      process.exit(1)
    })
}
