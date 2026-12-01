# OBU Tech Builders — Phase 1.2 Security Remediation Report

**Phase:** Phase 1.2 — Security Remediation & Verification  
**Project:** OBU Tech Builders (*Community Collaboration & Student Management Platform*)  
**Git Branch:** `phase-1-secure-foundation` (from baseline `e1f32c5`)  
**Date:** December 1, 2026

---

## 1. Original Findings F-01 through F-07 (and Status)

| Finding ID | Original Severity | Summary | Final Status |
| :--- | :--- | :--- | :--- |
| **F-01** | `HIGH` | `AuthContext` initialized `claims` to `null` instead of `undefined`; `isLoading` did not wait for `claims`; `getRoleHomeRoute(null)` returned `/login` causing an infinite redirect loop with `PublicOnlyRoute` on claim/profile mismatch or token fetch errors. | **RESOLVED** |
| **F-02** | `HIGH` | `reviewRegistration` and `updateUserRoleAndStatus` did not revoke refresh tokens (`auth.revokeRefreshTokens`), allowing suspended/rejected/demoted users to retain valid refresh/ID tokens (notably affecting `storage.rules`). | **RESOLVED** |
| **F-03** | `HIGH` | `provisionAdmin.mjs` did not reserve `usernames/{usernameLower}` or unique staff IDs and could promote an existing non-admin without explicit opt-in; `registerStudentAccount` silently swallowed `auth.deleteUser` failures on transaction rollback. | **RESOLVED** |
| **F-04** | `MEDIUM` | Cloud Functions (`registerStudentAccount`, `reviewRegistration`, `updateUserRoleAndStatus`) had `0` automated emulator execution tests. | **RESOLVED** |
| **F-05** | `MEDIUM` | `reviewRegistration` and `updateUserRoleAndStatus` read outside transactions before `batch.commit()`; `firestore.rules` lacked validation on `bio` and `profilePhotoUrl`, and Admin client updates could mutate `email`/`username`/`studentId`. | **RESOLVED** |
| **F-06** | `MEDIUM` | `storage.rules` granted `read` access to any active user (`isActive()`), broader than Phase 1 `firestore.rules` isolation. | **RESOLVED** |
| **F-07** | `MEDIUM` | Missing emulator tests for `studentIds`, `leader` isolation, `inactive`/`rejected` accounts, Storage `> 2MB`/unauthenticated/suspended/delete ownership, and Admin disallowed identity edits. | **RESOLVED** |

*(Also addressed `F-09` minor item: `StudentFoundationPage.jsx` now syncs form inputs via `key` when `profile` updates, and `registrationService.js` provides a clear recovery message if post-registration sign-in fails transiently.)*

---

## 2. Summary of Fixes Implemented

### F-01: Authentication Initialization & Route Guards
- Updated [src/contexts/AuthContext.jsx](src/contexts/AuthContext.jsx):
  - `claims` now initializes to `undefined`, and `isLoading` stays `true` until `currentUser`, `claims`, and `profile` have all resolved.
  - Added distinct `claimsError`, `hasValidClaims`, `hasRoleMismatch`, and `hasStatusMismatch` tracking.
  - Guarded automatic token force-refresh (`refreshAttemptedKeyRef`) runs at most once per `(uid, role, accountStatus)` transition to prevent refresh loops.
  - `isActive` requires valid matching Custom Claims AND `accountStatus === 'active'` in both claims and Firestore profile.
- Updated [src/config/constants.js](src/config/constants.js), [src/components/guards/ProtectedRoute.jsx](src/components/guards/ProtectedRoute.jsx), [src/pages/auth/AccountStatusPage.jsx](src/pages/auth/AccountStatusPage.jsx), [src/pages/auth/LoginPage.jsx](src/pages/auth/LoginPage.jsx), and [src/pages/dashboard/DashboardRedirectPage.jsx](src/pages/dashboard/DashboardRedirectPage.jsx):
  - `getRoleHomeRoute(null)` now returns `null` (never `/login`).
  - `ProtectedRoute` renders a recoverable `SessionVerificationError` view (`Refresh Session` / `Sign Out`) on `claimsError`, `authError`, missing claims, or `hasRoleMismatch`.
  - `PublicOnlyRoute` redirects unverified/mismatched active sessions to `/account-status` instead of `/login`, eliminating any redirect cycle.

### F-02 & Step 9: Refresh Token Revocation & Transactional Cloud Functions
- Created modular [functions/firebaseAdmin.js](functions/firebaseAdmin.js) and [functions/handlers.js](functions/handlers.js) wired by [functions/index.js](functions/index.js):
  - `assertActiveAdmin()` verifies `request.auth`, Custom Claims (`role === 'admin' && accountStatus === 'active'`), live Firestore `users/{callerUid}`, `!callerRecord.disabled`, and `tokensValidAfterTime` against `auth_time` so revoked Admin sessions are rejected by backend callables even before JWT expiry.
  - `handleReviewRegistration` and `handleUpdateUserRoleAndStatus` now execute state validation, profile updates, and `auditLogs` writes atomically inside `db.runTransaction(...)` (strict read-before-write).
  - Compensating Firestore rollback + revert audit logging runs if `auth.setCustomUserClaims()` fails after transaction commit.
  - `auth.revokeRefreshTokens(targetUid)` is called on registration rejection (`reviewRegistration`), non-active status transitions (`suspended`, `inactive`, `rejected`, `pending`), and role changes (`updateUserRoleAndStatus`).

### F-03: Admin Provisioning & Registration Rollback Integrity
- Updated [functions/scripts/provisionAdmin.mjs](functions/scripts/provisionAdmin.mjs):
  - Enforces `--promote-existing` opt-in before elevating an existing non-admin Auth/Firestore account.
  - Atomically checks and reserves `usernames/{usernameLower}` and unique staff identifiers (`ADMIN-<uidPrefix>`) in `studentIds/` inside `db.runTransaction(...)`.
  - Detects already-provisioned Admins idempotently (`status: 'already_admin'`), revokes refresh tokens on promotion, and rolls back newly created Auth users if the Firestore transaction fails.
- Updated `handleRegisterStudent` in [functions/handlers.js](functions/handlers.js):
  - If Auth user rollback (`auth.deleteUser`) fails after a Firestore transaction failure, logs the UID/error (without passwords or secrets) and writes an entry to `reconciliationQueue/{uid}` (`ORPHANED_AUTH_USER`) for administrator cleanup.

### F-05, F-06 & F-07: Firestore Rules, Storage Rules & Emulator Test Coverage
- Updated [firestore.rules](firestore.rules):
  - Added `hasValidProfileFields(data)` validating `fullName` (`2–100` chars), `bio` (`string <= 300`), and `profilePhotoUrl` (`string <= 500`, empty or `https://`).
  - Expanded Admin client-update deny list to include `email`, `emailLower`, `username`, `usernameLower`, `studentId`, `studentIdUpper`, `rejectedAt`, `rejectedBy`, `rejectionReason`.
  - Added `reconciliationQueue/{docId}` (`allow read: if isAdmin(); allow write: if false;`).
- Updated [storage.rules](storage.rules):
  - Restricted `read` on `users/{userId}/profile/{fileName}` to `(isActive() && request.auth.uid == userId) || isAdmin()`, blocking non-owners and non-active accounts (`pending`, `suspended`, `inactive`, `rejected`).
  - Enforced `fileName.size()` bounds (`1–120`), `<= 2MB`, and `image/(jpeg|png|webp)`.

---

## 3. Files Modified & Created in Phase 1.2

### Created
- `functions/firebaseAdmin.js`
- `functions/handlers.js`
- `tests/unit/authContext.test.jsx`
- `tests/functions/functionsEmulator.test.js`
- `OBU_TECH_BUILDERS_PHASE_1_2_REMEDIATION_REPORT.md`

### Modified
- `package.json` (added `test:functions` script)
- `firestore.rules`
- `storage.rules`
- `functions/index.js`
- `functions/scripts/provisionAdmin.mjs`
- `src/config/constants.js`
- `src/contexts/AuthContext.jsx`
- `src/components/guards/ProtectedRoute.jsx`
- `src/services/registrationService.js`
- `src/pages/auth/AccountStatusPage.jsx`
- `src/pages/auth/LoginPage.jsx`
- `src/pages/dashboard/DashboardRedirectPage.jsx`
- `src/pages/roles/StudentFoundationPage.jsx`
- `tests/unit/protectedRoute.test.jsx`
- `tests/rules/securityRules.test.js`
- `docs/ADMIN_PROVISIONING.md`
- `README.md`

---

## 4. Tests Added & Executed

1. **Unit & UI Tests (`npm.cmd run test` — 4 files, 23 tests):**
   - `tests/unit/validators.test.js` (4 tests)
   - `tests/unit/authContext.test.jsx` (2 tests: pending claims loading hold, `claimsError` secure failure)
   - `tests/unit/protectedRoute.test.jsx` (12 tests: loading, unauthenticated, pending, suspended, inactive, rejected, missing claims, claims error, role mismatch, `PublicOnlyRoute` no-loop guarantee, role redirects)
   - `tests/unit/authAndRegisterUI.test.jsx` (5 tests)
2. **Security Rules Emulator Tests (`npm.cmd run test:rules` inside `firebase.cmd emulators:exec --only auth,firestore,storage` — 1 file, 7 tests):**
   - Firestore tests covering unauthenticated denial (`users`, `students`, `usernames`, `studentIds`, `auditLogs`, `reconciliationQueue`), pending/inactive/rejected isolation, student validation (`bio`/`profilePhotoUrl`/`fullName`) & escalation blocks, `leader` isolation & self-promotion block, suspended user stale-claim block, and Admin identity/audit immutability.
   - Storage tests covering owner upload/read/delete, non-owner read/overwrite/delete denial, Admin read access, unauthenticated & pending/suspended/inactive/rejected denial, `> 2MB` rejection, and invalid MIME rejection.
3. **Cloud Functions Emulator Tests (`npm.cmd run test:functions` inside `firebase.cmd emulators:exec --only auth,firestore,storage` — 1 file, 11 tests):**
   - `registerStudentAccount`: valid registration (claims, profile, `usernames`, `studentIds`, `auditLogs`, zero password in Firestore), invalid inputs, duplicate email/username/Student ID, concurrent same-username & same-Student-ID race conditions, Auth rollback on Firestore failure, and `reconciliationQueue` logging on Auth cleanup failure.
   - `reviewRegistration` & `updateUserRoleAndStatus`: Admin authz, student/leader/unauthenticated/suspended-admin/revoked-token rejections, concurrent double-approval conflict handling, invalid status transitions, rejection + token revocation, role promotion + suspension + token revocation + `auditLogs`.
   - `provisionAdmin.mjs`: creation + username/staffId reservation, idempotency, refusal to overwrite existing student without `--promote-existing`, and explicit promotion.
4. **ESLint & Production Build:**
   - `npm.cmd run lint`
   - `npm.cmd run build`

---

## 5. Test & Build Results

| Check | Result | Count / Output |
| :--- | :--- | :--- |
| **ESLint (`npm.cmd run lint`)** | **PASSED** | `0` errors, `0` warnings |
| **Unit & UI (`npm.cmd test`)** | **PASSED** | `4` test files, `23/23` tests passed |
| **Firestore & Storage Rules (`npm.cmd run test:rules`)** | **PASSED** | `1` test file, `7/7` tests passed (Firebase Emulators) |
| **Cloud Functions & Provisioning (`npm.cmd run test:functions`)** | **PASSED** | `1` test file, `11/11` tests passed (Auth + Firestore Emulators) |
| **Production Build (`npm.cmd run build`)** | **PASSED** | `dist/` built in `8.56s` (`0` errors) |

---

## 6. Remaining Risks & Unresolved Issues

1. **Firebase ID Token Stateless Expiry Window for Storage:** As documented in [docs/ADMIN_PROVISIONING.md](docs/ADMIN_PROVISIONING.md), Firebase ID tokens are stateless JWTs valid for up to 1 hour. While `firestore.rules` checks live Firestore `accountStatus` (immediate block) and `assertActiveAdmin` checks `tokensValidAfterTime`, `storage.rules` cannot query Firestore and enforces token claims until the already-issued ID token expires (up to 1 hour). Refresh-token revocation prevents minting new tokens.
2. **Functions HTTP Transport Wrapper Not Directly Probed via HTTP `5001`:** `tests/functions/functionsEmulator.test.js` tested `handlers.js` directly against live Auth and Firestore Emulators (which exercises identical Firebase Admin SDK calls, transactions, claims, and revocation); `functions/index.js` `onCall` wrappers are minimal pass-throughs verified by ESLint.
3. **App Check / Rate Limiting (Operational Pre-Launch):** Enabling Firebase App Check on `registerStudentAccount` is recommended prior to public production launch (`F-08`, low/operational).
4. **Live Firebase Console Actions Pending Approval:** Rotating the legacy admin password in Firebase Console, setting `.env.local`, running `provisionAdmin.mjs`, and deploying Phase 1 rules/functions remain unexecuted until explicit approval.

---

## 7. Git Branch, Deployment & Data Preservation Confirmation

- **Git Branch:** `phase-1-secure-foundation` (branched from pre-Phase-1 baseline commit `e1f32c5` on `main`).
- **Working Tree Status:** Contains all Phase 1 + Phase 1.2 changes and audit/remediation reports (uncommitted, ready for review/commit).
- **No Firebase Deployment:** Confirmed **0** deployments (`firebase deploy` was never run); all tests ran strictly against local Firebase Emulators.
- **Existing Student Data Preserved:** Confirmed the legacy `students` collection was **not** modified, migrated, or deleted.

---

## 8. Final Recommendation

**PASS — Phase 1 ready for Phase 2.**

All Phase 1.1 findings (`F-01` through `F-07`) have been resolved and verified with automated unit tests, ESLint, Vite production build, and live Firebase Auth/Firestore/Storage Emulator tests (`41/41` total tests passing).

**Stopping here and awaiting explicit project-owner approval** before deploying Phase 1 infrastructure or beginning **Phase 2**.
