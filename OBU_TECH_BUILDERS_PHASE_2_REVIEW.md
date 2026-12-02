# OBU Tech Builders — Phase 2 MVP Final Review

**Branch:** `phase-1-secure-foundation` (Baseline `b36ede4`)  
**Review Mode:** Read-only code, rules, tests, and regression audit  
**Final Verdict:** **PASS WITH CONDITIONS** *(Blocking issue C-01 must be fixed before commit)*

---

## 1. Critical Findings & Blocking Issues

### [BLOCKING] C-01 — Firestore Transaction Read-After-Write Crash When Updating Published Groups
- **Area:** Assignments / Data Integrity (`Manage Group`)
- **Location:** [phase2Handlers.js](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/functions/phase2Handlers.js#L405-L450)
- **Finding:** Inside `handleManageGroup`, `db.runTransaction(...)` executes writes (`tx.update(targetGroupRef, ...)` at lines 405–412 for `action === 'update'` and lines 431–434 for `action === 'reactivate'`) **before** executing `await tx.get(...)` on `groupMemberships` and `users` at lines 441–450 when `nextGroupData.isPublished && nextGroupData.status === 'active'`. Firestore transactions strictly require all reads to precede all writes, so editing any already-published group will fail at runtime.
- **Test Gap:** [phase2FunctionsEmulator.test.js](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/tests/functions/phase2FunctionsEmulator.test.js#L222-L253) only calls `handleManageGroup` `update` on an unpublished group (`isPublished: false`).
- **Required Fix:** Move the `groupMemberships` and member `tx.get(...)` reads before the first `tx.set`/`tx.update` in `handleManageGroup`, and add an emulator test updating a published group.

### [CRITICAL] C-02 — Preference Edits Remain Open After Final Assignments Are Published
- **Area:** Assignments (Preference Locking)
- **Location:** [phase2Handlers.js](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/functions/phase2Handlers.js#L846-L856), [phase2Handlers.js](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/functions/phase2Handlers.js#L1164-L1173), [StudentFoundationPage.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/pages/roles/StudentFoundationPage.jsx#L392-L394)
- **Finding:** `handlePublishGroupAssignments` sets `preferenceConfig/current.assignmentsPublished = true` without closing `isOpen`, while `handleSubmitLeaderPreferences` only checks `isOpen` and `deadline` (never `assignmentsPublished`). If Admin publishes assignments before the deadline expires (or with no deadline set), active students can continue modifying `leaderPreferences` post-publication.
- **Required Fix:** Reject submissions in `handleSubmitLeaderPreferences` when `config.assignmentsPublished === true` (and/or close `isOpen: false` on publish) and reflect that lock in `StudentFoundationPage.jsx`.

### [CRITICAL] C-03 — Stale Memberships on Group Deactivation & Single-vs-Multi-Group Drift
- **Area:** Assignments / Data Integrity
- **Location:** [phase2Handlers.js](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/functions/phase2Handlers.js#L413-L487), [phase2Handlers.js](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/functions/phase2Handlers.js#L678-L695), [phase2Handlers.js](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/functions/phase2Handlers.js#L1006-L1109), [AdminGroupsPage.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/pages/admin/AdminGroupsPage.jsx#L226-L229)
- **Finding:**
  1. Deactivating a group (`handleManageGroup`, `action: 'deactivate'`) removes the leader's `managedGroupIds` and deletes `publishedGroups/{groupId}`, but leaves active `groupMemberships` (`status: 'active'`) and student `users.groupIds` intact. Those students remain counted as active members of the inactive group.
  2. `handleManageGroupMembership` (`action: 'assign'`) blocks duplicate membership in the *same* group (line 605), but allows assigning an already-grouped student into a *second* group (`nextGroupIds.push(targetGroupId)`), whereas `handlePublishGroupAssignments` assumes at most one active group per student (`currentGroupByStudent.set(m.userId, m.groupId)` and `users.groupIds = [groupId]`), leaving any additional active membership and `memberCount` out of sync.
- **Required Fix:** Either enforce a single active group per student on `assign` (requiring `transfer`) or handle multi-group sets consistently in `handlePublishGroupAssignments`, and archive/mark `groupMemberships` + clean `users.groupIds` (with `membershipHistory` entries) when a group is deactivated. Also add an explicit `Promise.allSettled` concurrency test for `handleManageGroupMembership` / `handlePublishGroupAssignments`.

---

## 2. Review Focus Summary (Authorization, Privacy, Isolation, Drafts & Regression)

- **Authorization & Admin Operations ([firestore.rules](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/firestore.rules), [handlers.js](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/functions/handlers.js), [phase2Handlers.js](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/functions/phase2Handlers.js)):** Pass — all Phase 2 mutations run through `onCall` Cloud Functions guarded independently of UI by `assertActiveAdmin` / `assertActiveCaller` (Custom Claims, `disabled`, `tokensValidAfterTime`, and live Firestore `users/{uid}` status/role). Firestore Rules block all client writes (`allow write: if false`) on Phase 2, legacy `students`, and `auditLogs` collections.
- **Preference Privacy & Unpublished Drafts Isolation:** Pass — `leaderPreferences/{uid}` allows `get` only for owning active student or Admin and `list` only for Admins; `assignmentDrafts/{studentUid}` is Admin read-only (`allow read: if isAdmin()`); `publishedGroups`, `leaderProfiles`, and `groupMemberships` omit `email`, `studentId`, and ranked preference data.
- **Group Leader Isolation & Role Demotion:** Pass — Group Leaders can read only their own `groups` (`resource.data.leaderUid == request.auth.uid`) and their managed group's `groupMemberships` (`resource.data.groupId in currentUserData().managedGroupIds`), with zero access to `leaderPreferences`, `assignmentDrafts`, or `users` list. `handleUpdateUserRoleAndStatus` blocks demoting/restricting leaders with active `managedGroupIds` and deactivates `leaderProfiles` / `publishedLeaderIds` on removal.
- **Assignment Concurrency:** Transactional in `handleManageGroupMembership` and `handlePublishGroupAssignments` (`db.runTransaction` reads target capacities and memberships before writes), though `phase2FunctionsEmulator.test.js` lacks an explicit `Promise.allSettled` concurrency test (and `handleManageGroup` has the read-after-write defect noted in **C-01**).
- **Phase 1 Regression & Legacy Data:** Pass — Phase 1 authentication, registration atomicity, approval/rejection transitions, token revocation, `ProtectedRoute` guards, Storage Rules, and read-only legacy `students` protection remain intact.

---

## 3. Tests & Build Performed (Read-Only Local & Firebase Emulators)

| Check | Scope & Inspected Assertions | Result |
| --- | --- | --- |
| `npm.cmd run lint` | ESLint across all workspace JS/JSX files | **Passed** (0 errors, 0 warnings) |
| `npm.cmd test` | 5 files: Phase 1 `validators` (4), `authContext` (2), `protectedRoute` (12), `authAndRegisterUI` (5), Phase 2 `phase2ValidatorsAndUI` (4, PII omission & validator rules) | **Passed (27 / 27)** |
| `npm.cmd run test:rules` *(Emulator)* | `tests/rules/securityRules.test.js`: unauthenticated blocks, pending/suspended/inactive/rejected restrictions, active student field/role lock, leader isolation, Admin read-only enforcement on Phase 2/legacy/audit collections, `leaderPreferences`/`assignmentDrafts`/`publishedGroups` privacy, Storage rules | **Passed (8 / 8)** |
| `npm.cmd run test:functions` *(Emulator)* | `functionsEmulator.test.js` (11 tests: concurrent registration rollback, review race condition, role/status token revocation, `provisionAdmin`) + `phase2FunctionsEmulator.test.js` (3 tests: Admin student update, 1-leader-per-group, demotion guard, capacity + override, membership history, preference deadline lock, draft vs `publishedGroups` PII check) | **Passed (14 / 14)** |
| `npm.cmd run build` | Vite production bundle (`vite build`, 2186 modules transformed) | **Passed** |

---

## 4. Recommendation

**PASS WITH CONDITIONS:** Hold the Phase 2 commit until **C-01** (blocking read-after-write transaction crash in `handleManageGroup`) is fixed and covered by an emulator test, and address **C-02** and **C-03** so post-publish preference locking and group deactivation/membership invariants remain consistent.
