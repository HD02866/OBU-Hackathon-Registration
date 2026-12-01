# OBU Tech Builders — Phase 1.1 Security Verification Audit

**Audit Type:** Independent Read-Only Security & Architecture Review  
**Scope:** Phase 1 Implementation (`phase-1-secure-foundation` branch)  
**Audit Date:** December 1, 2026  
**Target Firebase Project:** `obu-hackathon-competition` (no production resources modified or deployed)

---

## 1. Executive Summary

**Verdict:** **PASS WITH CONDITIONS — Specific issues must be resolved first.**

Phase 1 successfully eliminated the critical vulnerabilities identified in Phase 0: hardcoded admin credentials, client-side admin account seeding (`seedAdminAccount` / `ensureAdminExists`), candidate-password loops, email-based privilege bypasses, and unauthenticated public queries against the `students` collection have all been completely removed from the codebase and verified absent from the production build. Version-controlled `firestore.rules`, `storage.rules`, `firestore.indexes.json`, Cloud Functions (`functions/`), and CLI-only Admin provisioning (`functions/scripts/provisionAdmin.mjs`) are now in place, and existing `students` records remain untouched.

However, independent source inspection and test-gap analysis identified **three HIGH-severity** and **four MEDIUM-severity** defects that must be remediated before beginning Phase 2:
1. A potential **infinite redirect loop** in `AuthContext` + `ProtectedRoute` / `PublicOnlyRoute` when `claims` fail to load or temporarily mismatch `profile.role`.
2. **Stale ID/refresh token persistence for Firebase Storage** when a user is suspended, rejected, or demoted (`reviewRegistration` / `updateUserRoleAndStatus` do not call `auth.revokeRefreshTokens()`).
3. **Lack of username/studentId reservation in `provisionAdmin.mjs`** and silent Auth-user cleanup errors in `registerStudentAccount`, plus **zero automated execution tests** for the three Cloud Functions in `functions/index.js`.

---

## 2. Verified Results

### Verification Classification Ledger

| Category | Item | Evidence / Details |
| :--- | :--- | :--- |
| **Verified by source inspection** | Git branch, commit & working tree | Branch `phase-1-secure-foundation` from baseline `e1f32c5` on `main`. `git status --short` matches files listed in `OBU_TECH_BUILDERS_PHASE_1_REPORT.md` (plus `OBU_TECH_BUILDERS_PHASE_1_REPORT.md` itself). Working tree has uncommitted Phase 1 changes (not yet committed to `phase-1-secure-foundation`). |
| **Verified by source inspection** | Legacy credential & escalation removal | Deleted `src/firebase/auth.js`, `src/firebase/db.js`, `src/pages/AdminLoginPage.jsx`, and legacy modals. Scan of `src/`, `functions/`, `dist/`, and `index.html` found `0` matches for `ADMIN_PASSWORD`, `ADMIN_EMAIL`, `seedAdminAccount`, `ensureAdminExists`, `updatePassword`, legacy credential strings, or `auto-fix`. |
| **Verified by source inspection** | Auth & password handling | `src/services/authService.js` uses Firebase Auth (`signInWithEmailAndPassword`, `signOut`, `sendPasswordResetEmail`, `onIdTokenChanged`). No passwords stored in Firestore; `registerStudentAccount` passes password only to `auth.createUser`. |
| **Verified by source inspection** | Admin provisioning | `functions/scripts/provisionAdmin.mjs` uses `firebase-admin`, supports `GOOGLE_APPLICATION_CREDENTIALS` or emulator env vars, generates high-entropy random bootstrap secret in memory (when creating a new user) + `generatePasswordResetLink`, sets Custom Claims + `users/{uid}` + `auditLogs`. Safe to re-run for existing Auth users. |
| **Verified by source inspection** | Environment & secrets hygiene | `.env.example` holds placeholders only; `.gitignore` ignores `.env`, `.env.*` (except `.env.example`), `functions/node_modules`, `.firebase/`, and emulator debug logs. `src/firebase/config.js` reads `import.meta.env.VITE_FIREBASE_*`. |
| **Verified by test** | ESLint | `npm.cmd run lint` passed with `0` errors and `0` warnings. |
| **Verified by test** | Input normalization & validators | `tests/unit/validators.test.js` (`4/4` passed) verified client & server (`functions/validators.js`) normalization, email/username/studentId/password rules, and path-safe `base64url` encoding. |
| **Verified by test** | Frontend route guards & UI forms | `tests/unit/protectedRoute.test.jsx` (`6/6` passed) and `tests/unit/authAndRegisterUI.test.jsx` (`5/5` passed) with Firebase service calls mocked at unit boundaries. |
| **Verified by test** | Production Vite bundle | `npm.cmd run build` succeeded (`dist/index.html` 0.97 kB, CSS 53.98 kB, JS 798.10 kB); `dist/` secret scan returned `0` matches. |
| **Verified by test** | Firestore & Storage Rules (Emulator) | `firebase.cmd emulators:exec --only firestore,storage ... "npm.cmd run test:rules"` passed (`6/6` tests in `tests/rules/securityRules.test.js`). |
| **Reported but not independently verified** | Production Firebase Console state | Live deployed Firestore rules, Auth provider configuration, and existing production `students` documents in `obu-hackathon-competition` were **not** queried (no Firebase CLI auth/production access performed under read-only no-production-mutation rules). |
| **Not tested** | Cloud Functions runtime (`functions/index.js`) | `registerStudentAccount`, `reviewRegistration`, and `updateUserRoleAndStatus` were inspected in source and linted, but **not** executed against the Auth + Functions emulator. |
| **Not tested** | `provisionAdmin.mjs` execution | Inspected in source; intentionally not executed per audit rules. |
| **Not tested** | Full browser E2E Auth flows | Real Firebase Auth login, logout, password reset email, and session persistence across page reloads were not executed in a live browser/Auth emulator. |

### Cloud Functions Audit (`functions/index.js`)

| Function | Auth Required | Role / Status Check | Input Validation | Data Affected | Atomic? | Audit Log? |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`registerStudentAccount`** | None (Public `onCall`) | Always assigns `role: 'student'`, `accountStatus: 'pending'` | Server-side via `validateRegistrationInput()` (all 8 fields + normalization) | Auth user + claims, `users/{uid}`, `usernames/{u}`, `studentIds/{k}`, `auditLogs` | Firestore part is transactional; Auth `createUser` happens before transaction with delete rollback on failure (see Finding `F-03`) | Yes (`STUDENT_REGISTERED`) |
| **`reviewRegistration`** | Yes (`request.auth`) | Server-side `assertActiveAdmin`: token `role=='admin' && accountStatus=='active'` AND Firestore `users/{callerUid}` check | Validates `targetUid`, `decision in ['approve','reject']`, `reason` (`<=300` chars); requires target `accountStatus === 'pending'` | Target Auth claims + `users/{targetUid}` + `auditLogs` | **Partial** — reads `targetSnap` outside transaction; sets Auth claims before `batch.commit()` (see Finding `F-05`) | Yes (`REGISTRATION_APPROVED` / `REGISTRATION_REJECTED`) |
| **`updateUserRoleAndStatus`** | Yes (`request.auth`) | Server-side `assertActiveAdmin` (claims + Firestore) + blocks self-modification (`targetUid !== callerUid`) | Validates `targetUid`, `role in ROLES`, `accountStatus in ACCOUNT_STATUSES`, `reason` | Target Auth claims + `users/{targetUid}` + `auditLogs` | **Partial** — reads `targetSnap` outside transaction; sets Auth claims before `batch.commit()` (see Finding `F-05`) | Yes (`USER_ROLE_STATUS_UPDATED`) |

*(No other Cloud Functions exist in `functions/index.js`.)*

### Firestore Security Rules Permission Matrix (`firestore.rules`)

| Collection | Public (Guest) Read / Write | Student (`active`) Read / Write | Pending / Suspended / Rejected | Group Leader (`active`) Read / Write | Admin (`active`) Read / Write |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`users/{userId}`** | Read: Denied<br>Write: Denied | Read: `get` own only (`list` denied)<br>Write: `update` own `['fullName','bio','profilePhotoUrl','updatedAt']` only (`create`/`delete` denied) | Read: `get` own only (`list` denied)<br>Write: Denied | Read: `get` own only (`list` denied in Phase 1)<br>Write: `update` own safe profile fields only | Read: `get` & `list` all<br>Write: `update` excluding `uid`, `role`, `accountStatus`, `isAdmin`, `approvedAt`, `approvedBy`, `groupIds`, `managedGroupIds`, `createdAt` (`create`/`delete` denied) |
| **`usernames/{u}`** | Read: Denied<br>Write: Denied | Read: Denied<br>Write: Denied | Read: Denied<br>Write: Denied | Read: Denied<br>Write: Denied | Read: Denied<br>Write: Denied (Cloud Functions only) |
| **`studentIds/{k}`** | Read: Denied<br>Write: Denied | Read: Denied<br>Write: Denied | Read: Denied<br>Write: Denied | Read: Denied<br>Write: Denied | Read: Denied<br>Write: Denied (Cloud Functions only) |
| **`students/{id}` (Legacy)** | Read: Denied<br>Write: Denied | Read: Denied<br>Write: Denied | Read: Denied<br>Write: Denied | Read: Denied<br>Write: Denied | Read: Allowed<br>Write: Denied (preserved read-only) |
| **`auditLogs/{id}`** | Read: Denied<br>Write: Denied | Read: Denied<br>Write: Denied | Read: Denied<br>Write: Denied | Read: Denied<br>Write: Denied | Read: Allowed<br>Write: Denied (Cloud Functions only) |
| **`registrationRequests`** | Not created in Phase 1 (default deny) | Default deny | Default deny | Default deny | Default deny |
| **Any other path** | Default deny | Default deny | Default deny | Default deny | Default deny |

---

## 3. Security Findings

### Finding `F-01` — HIGH
- **Severity:** `HIGH`
- **File & Function/Rule:** `src/contexts/AuthContext.jsx` (`AuthProvider`, lines 9–10, 83–91), `src/components/guards/ProtectedRoute.jsx` (lines 43–44, 68), `src/config/constants.js` (`getRoleHomeRoute`, line 57)
- **Description:** `claims` initializes to `null` instead of `undefined` and `isLoading` does not wait for `claims`. More critically, when `isAuthenticated` is `true` and `accountStatus === 'active'`, if `claims.role !== profile.role` (during a promotion/token refresh window) or `getIdTokenResult()` fails (`claims === null`), `role` evaluates to `null`. Both `ProtectedRoute` and `PublicOnlyRoute` then call `getRoleHomeRoute(null)` which returns `/login`, causing an **infinite client-side redirect loop** on `/login`.
- **Real-World Risk:** Recently promoted/approved users or users experiencing a transient token fetch failure can get trapped in an unrecoverable browser redirect loop.
- **Recommended Correction:** Initialize `claims` as `undefined`, include `claims === undefined` in `isLoading`, redirect role-mismatch/unknown-role states to a safe fallback or `/account-status` / error screen rather than `/login` inside `PublicOnlyRoute`, and only apply `PublicOnlyRoute` redirect when `getRoleHomeRoute(role) !== ROUTES.LOGIN` (or handle `authError` explicitly).

### Finding `F-02` — HIGH
- **Severity:** `HIGH`
- **File & Function/Rule:** `functions/index.js` (`reviewRegistration` lines 242–280, `updateUserRoleAndStatus` lines 326–352), `storage.rules` (lines 9–29)
- **Description:** While `firestore.rules` checks live Firestore `currentUserData().accountStatus == 'active'` (immediately blocking suspended/inactive/rejected users even with valid JWTs), `storage.rules` cannot query Firestore and relies solely on `request.auth.token.accountStatus == 'active'`. Neither `reviewRegistration` nor `updateUserRoleAndStatus` calls `auth.revokeRefreshTokens(targetUid)`.
- **Real-World Risk:** A user whose account is suspended, deactivated, or demoted retains a valid Firebase ID token for up to 60 minutes (and can refresh tokens unless revoked), allowing them to continue uploading or deleting profile files in Firebase Storage until token expiry.
- **Recommended Correction:** Call `await auth.revokeRefreshTokens(targetUid)` in `updateUserRoleAndStatus` (and on rejection in `reviewRegistration`), and optionally set `{ disabled: true }` on Firebase Auth for `suspended`/`inactive` if restriction screens are shown at sign-in via error mapping (or rely on `revokeRefreshTokens` + short-lived session enforcement and document the up-to-1-hour Storage JWT window).

### Finding `F-03` — HIGH
- **Severity:** `HIGH`
- **File & Function/Rule:** `functions/scripts/provisionAdmin.mjs` (lines 42, 95–120), `functions/index.js` (`registerStudentAccount` lines 101–204)
- **Description:**
  1. `provisionAdmin.mjs` sets `username` and `studentId: 'ADMIN-STAFF'` on `users/{uid}` without checking or reserving `usernames/{usernameLower}` or `studentIds/{key}` in Firestore. If two admins are created, both share `ADMIN-STAFF`, and a student could later register with the admin's username. Also, `email.split('@')[0]` could start with a digit or collide.
  2. In `registerStudentAccount`, if the Firestore transaction fails after `auth.createUser`, `await auth.deleteUser(createdUser.uid).catch(() => {})` silently swallows cleanup failures, which could leave an orphaned Firebase Auth user without a `users/{uid}` profile (preventing re-registration with that email).
- **Real-World Risk:** Username collision between students and provisioned admins, or orphaned Auth accounts after transient Firestore errors.
- **Recommended Correction:** Reserve `usernames/{usernameLower}` in `provisionAdmin.mjs` (and validate username format; avoid duplicate `ADMIN-STAFF` keys in `studentIds`), and log/alert if `auth.deleteUser` fails in `registerStudentAccount` (or handle orphan Auth accounts that lack a `users/{uid}` doc during recovery).

### Finding `F-04` — MEDIUM
- **Severity:** `MEDIUM`
- **File & Function/Rule:** `functions/index.js` (all 3 callables — test coverage gap)
- **Description:** None of the three Cloud Functions (`registerStudentAccount`, `reviewRegistration`, `updateUserRoleAndStatus`) have automated unit or Firebase Functions Emulator tests. Only input validation (`functions/validators.js`) was executed in `tests/unit/validators.test.js`.
- **Real-World Risk:** Regressions in authorization checks (`assertActiveAdmin`), transaction rollback, concurrent duplicate registration race conditions, or Custom Claim updates would not be caught before deployment.
- **Recommended Correction:** Add automated tests running against `firebase emulators:exec --only auth,firestore,functions` covering `registerStudentAccount` (including concurrent duplicate username/studentId calls), `reviewRegistration`, and `updateUserRoleAndStatus` (including non-admin rejection and self-modification rejection).

### Finding `F-05` — MEDIUM
- **Severity:** `MEDIUM`
- **File & Function/Rule:** `functions/index.js` (`reviewRegistration` lines 225–281, `updateUserRoleAndStatus` lines 316–353)
- **Description:** Both Admin callables read `targetRef.get()` outside a transaction, then call `auth.setCustomUserClaims(...)`, then call `batch.commit()`. Two simultaneous calls to `reviewRegistration` on the same pending user can race past the `accountStatus !== 'pending'` check, and if `batch.commit()` fails after `setCustomUserClaims`, Auth claims and Firestore profile state diverge.
- **Real-World Risk:** Duplicate/conflicting approval audit logs or claim-to-profile desynchronization under concurrent admin clicks or transient Firestore failure.
- **Recommended Correction:** Perform the state check and update + `auditLogs` write inside `db.runTransaction(...)`, and synchronize Custom Claims consistently (with compensating error logging if claims fail).

### Finding `F-06` — MEDIUM
- **Severity:** `MEDIUM`
- **File & Function/Rule:** `firestore.rules` (`users/{userId}` lines 62–87)
- **Description:**
  1. Active users updating their own `bio` or `profilePhotoUrl` have no type or size validation in `firestore.rules` (only `fullName` is type/length-checked). A malicious client using the Firestore SDK directly could store arbitrary non-string objects or oversized strings in `bio` or `profilePhotoUrl`.
  2. Admins using the client SDK directly are blocked from editing `role`/`accountStatus`, but are not blocked from editing `email`, `emailLower`, `username`, `usernameLower`, `studentId`, or `studentIdUpper` directly without updating `usernames/`, `studentIds/`, or Firebase Auth.
- **Real-World Risk:** Unbounded/malformed profile fields or broken uniqueness indexes if an Admin edits identity fields directly from client code in later phases.
- **Recommended Correction:** Enforce `bio is string && bio.size() <= 300` and `profilePhotoUrl is string && profilePhotoUrl.size() <= 500` in `firestore.rules`, and add `email`, `emailLower`, `username`, `usernameLower`, `studentId`, `studentIdUpper` to the Admin client-update deny list (route identity edits through Cloud Functions).

### Finding `F-07` — MEDIUM
- **Severity:** `MEDIUM`
- **File & Function/Rule:** `storage.rules` (line 23)
- **Description:** `allow read: if isSignedIn() && (request.auth.uid == userId || isActive() || isAdmin());` grants every active student read access to any other user's `/users/{userId}/profile/{fileName}` object, which is broader than Phase 1 `firestore.rules` (where `users/{userId}` is readable only by the owner or an Admin). Also missing `fileName` extension/size-on-update checks in emulator tests.
- **Real-World Risk:** Minor privacy mismatch in Phase 1 (active users can read profile images of users whose profiles they cannot list/read in Firestore).
- **Recommended Correction:** In Phase 1 (until public/community profiles are introduced in Phase 3), restrict Storage `read` on `users/{userId}/profile/{fileName}` to `request.auth.uid == userId || isAdmin()`, or explicitly document and test intentional shared profile photo visibility.

### Finding `F-08` — LOW
- **Severity:** `LOW`
- **File & Function/Rule:** `functions/index.js` (`registerStudentAccount` lines 63–96), `src/services/registrationService.js` (lines 28–35)
- **Description:**
  1. `registerStudentAccount` has no App Check enforcement (`enforceAppCheck: true`) or rate limiting and returns field-specific `already-exists` messages (`email`, `username`, `studentId`). Unauthenticated bots could probe whether an email/Student ID is registered.
  2. In `registrationService.js`, if `registerStudentAccount` succeeds and the follow-up `signInWithEmailAndPassword` fails transiently, retrying submission fails with `"already registered"`.
- **Real-World Risk:** Account-existence probing (no PII fields exposed) and minor registration UX confusion on transient post-signup sign-in failure.
- **Recommended Correction:** Enable Firebase App Check before public launch and handle post-registration sign-in failures by directing the user to `/login`.

### Finding `F-09` — LOW
- **Severity:** `LOW`
- **File & Function/Rule:** `src/pages/roles/StudentFoundationPage.jsx` (lines 9–10), `src/firebase/config.js` (lines 25–34), `package.json`
- **Description:**
  1. `StudentFoundationPage` initializes `fullName` and `bio` via `useState(profile?.fullName ?? '')` without syncing if `profile` updates asynchronously.
  2. `src/firebase/config.js` falls back to `projectId: 'obu-hackathon-competition'` in `safeConfig` when unconfigured (though `assertConfigured()` blocks login/register calls when `!isFirebaseConfigured && !USE_EMULATORS`, `userService.js` does not call `assertConfigured()`).
  3. `gh-pages`, `autoprefixer`, and `postcss` remain unused in `package.json`.
- **Real-World Risk:** Minor UI staleness and developer ergonomics.
- **Recommended Correction:** Sync form state when `profile` changes, avoid real `projectId` fallback in `safeConfig`, and remove unused devDependencies during Phase 1 cleanup.

---

## 4. Test Coverage Matrix

| Security Scenario | Implemented Test | Status | Security Importance |
| :--- | :--- | :--- | :--- |
| Unauthenticated read/write blocked (`users`, `students`, `usernames`, `auditLogs`, fake admin) | `tests/rules/securityRules.test.js` #1 | **Executed & Passed** | Critical |
| Pending user read own only; blocked from list, bio edit, self-approval | `tests/rules/securityRules.test.js` #2 | **Executed & Passed** | Critical |
| Active student blocked from role escalation (`admin`/`leader`), status change, `groupIds`, reading others/legacy `students`/`auditLogs`, deleting self | `tests/rules/securityRules.test.js` #3 | **Executed & Passed** | Critical |
| Suspended user blocked immediately in Firestore even with stale `active` JWT claim | `tests/rules/securityRules.test.js` #4 | **Executed & Passed** | Critical |
| Active admin read access + immutability of legacy `students`, `auditLogs`, and direct client role edits | `tests/rules/securityRules.test.js` #5 | **Executed & Passed** | Critical |
| Storage active owner upload + block other user path, invalid MIME, pending user | `tests/rules/securityRules.test.js` #6 | **Executed & Passed** | High |
| Frontend `ProtectedRoute` role & status redirects | `tests/unit/protectedRoute.test.jsx` (6 tests) | **Executed & Passed** (mocked auth context) | High |
| Validator normalization, password strength, UI form validation | `tests/unit/validators.test.js` (4 tests), `authAndRegisterUI.test.jsx` (5 tests) | **Executed & Passed** (mocked Firebase calls) | High |
| `studentIds/{key}` direct client read/write denial | — | **Missing** | High |
| Group Leader (`leader`) Firestore isolation & non-admin enforcement | — | **Missing** | High |
| Inactive & Rejected user Firestore + Storage denial | — | **Missing** | High |
| Storage `> 2MB` size limit, unauthenticated access, suspended user, delete ownership | — | **Missing** | High |
| Admin updating disallowed identity fields (`email`, `username`, `studentId`) via client SDK | — | **Missing** | Medium |
| `registerStudentAccount` Cloud Function + concurrent username/studentId race condition | — | **Missing** | High |
| `reviewRegistration` & `updateUserRoleAndStatus` Cloud Functions (authz, self-mod block, auditLog) | — | **Missing** | High |
| Stale JWT token revocation test on Storage after suspension | — | **Missing** | High |

---

## 5. Data Preservation Status

- **Legacy `students` Collection Status:** **Safe / Preserved.** No code in `src/` or `functions/` writes to, deletes, or modifies `students`. `firestore.rules` restricts `students/{studentDocId}` to `allow read: if isAdmin(); allow write: if false;`, blocking unauthenticated and student reads while keeping historical hackathon data intact for Admins (`AdminFoundationPage` calls `getCountFromServer` read-only).
- **Duplicate Risk Against Legacy Data:** New community registrations write to `users/{uid}`, `usernames/{u}`, and `studentIds/{k}`. By design (`docs/DATA_PRESERVATION.md`), `registerStudentAccount` does not block someone from creating an OBU Tech Builders account simply because they participated in the prior hackathon (`students`).
- **Future Migration Risks (Phase 3+):**
  - Legacy `students` documents lack `uid`, `username`, `password`, normalized `emailLower`, and `studentIdUpper`.
  - Any future Phase 3 migration script must take a pre-migration Firestore backup (`gcloud firestore export`), normalize emails/Student IDs, skip or link records whose `emailLower` or `studentIdUpper` already exists in `users`/`studentIds` (to avoid duplicates), and retain legacy `students` read-only.

---

## 6. Phase 2 Readiness Checklist

| Readiness Item | Status | Notes |
| :--- | :---: | :--- |
| Hardcoded Admin credentials & client seeding completely removed | **PASS** | Verified by source inspection & bundle scan (`0` matches). |
| Environment configuration & `.gitignore` exclude secrets | **PASS** | Verified in `.env.example`, `.gitignore`, `src/firebase/config.js`. |
| Legacy `students` data preserved read-only | **PASS** | Verified in `firestore.rules` and `userService.js`. |
| ESLint, Unit/UI tests, and Vite production build pass | **PASS** | `lint` 0 errors, `15/15` unit tests, `vite build` succeeded. |
| Firestore & Storage Security Rules tested in Emulator | **PASS** | `6/6` tests passed (`firestore` + `storage` emulators). |
| AuthContext / ProtectedRoute handle claim mismatch without redirect loops | **FAIL** | Finding `F-01`: `claims === null` / mismatch redirects to `/login` inside `PublicOnlyRoute`. |
| Suspended/demoted users have tokens revoked for Storage & Auth | **FAIL** | Finding `F-02`: `revokeRefreshTokens` missing in Cloud Functions; Storage allows 1h stale token window. |
| Admin provisioning reserves `usernames` & avoids `ADMIN-STAFF` collisions | **FAIL** | Finding `F-03`: `provisionAdmin.mjs` skips `usernames` reservation. |
| Cloud Functions tested end-to-end in Auth + Functions Emulators | **NOT VERIFIED** | Finding `F-04`: Functions exist and lint cleanly, but have 0 emulator execution tests. |
| `firestore.rules` validates all self-editable fields (`bio`, `profilePhotoUrl`) | **FAIL** | Finding `F-06`: Missing string/length bounds on `bio` and `profilePhotoUrl`. |
| Production Firebase Console rules & admin password rotation verified | **NOT VERIFIED** | Live Firebase project untouched during Phase 0/1/1.1 read-only phases. |

---

## 7. Required Fixes (Minimum Before Phase 2)

Do **not** implement these during this audit; complete them in a short **Phase 1.2 Remediation** step before Phase 2:

1. **Fix `AuthContext` + `ProtectedRoute` Redirect Loop (`F-01`):**
   - Track `claims` initial state as `undefined` and include `claims === undefined` in `isLoading`.
   - Never use `/login` as the fallback inside `getRoleHomeRoute(null)` for authenticated users; introduce a safe error/status fallback or render an explicit session-verification notice when `isAuthenticated && accountStatus === 'active' && !role`.
2. **Revoke Refresh Tokens on Status Restriction / Role Change (`F-02`):**
   - Call `await auth.revokeRefreshTokens(targetUid)` in `updateUserRoleAndStatus` (when status becomes non-active or role changes) and in `reviewRegistration` (on rejection).
3. **Update `provisionAdmin.mjs` & Transaction Integrity (`F-03`, `F-05`):**
   - Reserve `usernames/{usernameLower}` in `provisionAdmin.mjs` (and use unique `studentId` per staff/admin or skip `studentIds` reservation cleanly).
   - Wrap `reviewRegistration` and `updateUserRoleAndStatus` Firestore checks/updates inside `db.runTransaction(...)`.
4. **Harden `firestore.rules` & `storage.rules` (`F-06`, `F-07`):**
   - Add string type + max-length checks on `bio` (`<= 300`) and `profilePhotoUrl` (`<= 500`) for user self-updates.
   - Block client-side Admin edits to `email`, `emailLower`, `username`, `usernameLower`, `studentId`, `studentIdUpper`.
   - Restrict `storage.rules` profile `read` in Phase 1 to owner or admin (`request.auth.uid == userId || isAdmin()`).
5. **Expand Emulator Test Suite (`F-04` + Section 4 gaps):**
   - Add emulator tests for `studentIds`, `leader`, `inactive`/`rejected`, Storage `> 2MB`/unauthenticated/suspended/delete-ownership, and **Auth + Functions emulator tests** for `registerStudentAccount` (including concurrent race test), `reviewRegistration`, and `updateUserRoleAndStatus`.
6. **Live Firebase Hygiene Check (Owner Action):**
   - Rotate the legacy admin password in Firebase Console, create `.env.local`, and deploy Phase 1 rules/functions only after approving the remediation pass.

---

## 8. Final Recommendation

**Hold Phase 2 briefly and execute a focused Phase 1.2 Security Remediation & Emulator Verification pass.**

Phase 1's architecture is clean and decisively eliminates the catastrophic Phase 0 security holes, so no redesign is needed. Resolving the `AuthContext` redirect loop (`F-01`), adding token revocation (`F-02`), tightening the Firestore/Storage field rules (`F-06`, `F-07`), fixing `provisionAdmin.mjs` username reservation (`F-03`), and verifying all three Cloud Functions inside the Firebase Emulator Suite (`F-04`) will close the remaining security gaps and give full confidence before building Phase 2 features on top of this foundation.

---
*End of Phase 1.1 Read-Only Security Verification Audit. Awaiting project owner instructions.*
