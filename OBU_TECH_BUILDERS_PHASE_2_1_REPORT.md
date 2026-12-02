# OBU Tech Builders — Phase 2.1 Critical Remediation Report

**Branch:** `phase-1-secure-foundation`  
**Baseline Commit:** `b36ede4`  
**Scope:** Remediation of findings **C-01**, **C-02**, and **C-03** from [OBU_TECH_BUILDERS_PHASE_2_REVIEW.md](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/OBU_TECH_BUILDERS_PHASE_2_REVIEW.md)  
**Status:** Resolved & Verified Locally (Not Deployed, Not Committed, Not Pushed)

---

## 1. Fixes Implemented

### C-01 — Transaction Ordering in `handleManageGroup`
- **File:** [phase2Handlers.js](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/functions/phase2Handlers.js#L372-L580)
- **Fix:** Refactored `handleManageGroup`'s `db.runTransaction(...)` block so `nextStatus` and `nextIsPublished` are computed before any writes, and all `tx.get(...)` reads for `groupMemberships` and member `users/{uid}` documents execute strictly before the first `tx.set`/`tx.update`/`tx.delete`.
- **Preserved Behavior:** Admin authorization (`assertActiveAdmin`), 1-leader-per-group checks, and `publishedGroups` sanitized member/leader synchronization remain intact. Editing or reactivating an active published group now succeeds without triggering Firestore read-after-write transaction failures, and attaching `managedGroupIds` only applies when `nextGroupData.status === 'active'`.

### C-02 — Post-Publication Preference Locking
- **Files:** [phase2Handlers.js](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/functions/phase2Handlers.js#L914-L934), [phase2Handlers.js](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/functions/phase2Handlers.js#L1241-L1250), [StudentFoundationPage.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/pages/roles/StudentFoundationPage.jsx#L392-L465)
- **Fix:**
  - `handlePublishGroupAssignments` now atomically sets `isOpen: false` alongside `assignmentsPublished: true` on `preferenceConfig/current` inside the publish transaction.
  - `handleSubmitLeaderPreferences` now checks `config.assignmentsPublished === true` first and rejects preference submissions (`failed-precondition`), regardless of whether `isOpen` or `deadline` would otherwise permit editing.
  - Updated `StudentFoundationPage.jsx` (`isAssignmentsPublished`) so the Student Portal locks preference controls and shows `Locked (Assignments Published)` once assignments are published.

### C-03 — Single-Active-Group & Deactivation Membership Integrity
- **Files:** [phase2Handlers.js](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/functions/phase2Handlers.js#L492-L545), [phase2Handlers.js](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/functions/phase2Handlers.js#L642-L702), [AdminGroupsPage.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/pages/admin/AdminGroupsPage.jsx#L226-L230)
- **Fixes:**
  - **Single-active-group enforcement:** Inside `handleManageGroupMembership`, `action === 'assign'` now queries active `groupMemberships` (`userId == studentUid`, `status == 'active'`) inside the transaction before writes and rejects assigning a student who already holds any active group membership (directing callers to use `transfer`). `users/{studentUid}.groupIds` is written deterministically as `[targetGroupId]` on `assign`/`transfer` and filtered on `remove`. `AdminGroupsPage.jsx` also filters already-grouped students out of the direct Assign dropdown (`activeMemberIds`).
  - **Group deactivation reconciliation:** Inside `handleManageGroup` (`action === 'deactivate'`), all active `groupMemberships` for the deactivated group are transitioned to `status: 'removed'`, `users/{uid}.groupIds` removes the deactivated `groupId`, `groups/{groupId}.memberCount` resets to `0`, `leader.managedGroupIds` and `leaderProfiles.assignedGroupId` are cleared, `publishedGroups/{groupId}` is removed, and immutable `membershipHistory` (`action: 'remove'`) records are preserved.

---

## 2. Tests Added

In [phase2FunctionsEmulator.test.js](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/tests/functions/phase2FunctionsEmulator.test.js):
- **C-01:** Added verification editing an already-published group (`handleManageGroup` `action: 'update'`, including leader swap, capacity, track, and name) and asserting `publishedGroups` updates cleanly with zero PII fields (`email`, `studentId`, `rankedLeaderIds`).
- **C-02:** Added verification that `handlePublishGroupAssignments` sets `isOpen: false` and `assignmentsPublished: true`, and that `handleSubmitLeaderPreferences` rejects submissions even if an Admin re-opens `isOpen: true` with a future deadline afterward.
- **C-03:** Added assertions verifying:
  1. Assigning an already-grouped student to a second active group fails.
  2. Concurrent `Promise.allSettled` assign calls for one student across two active groups allow only 1 fulfillment and leave `groupIds.length === 1`.
  3. Concurrent `Promise.allSettled` publish calls allow only 1 execution.
  4. Deactivating a group with active members sets `groups.memberCount = 0`, marks `groupMemberships` `status: 'removed'`, clears student `groupIds` and leader `managedGroupIds`, and preserves `membershipHistory` (`assign` + `remove`).

---

## 3. Verification Results

All checks ran locally after all Phase 2.1 edits (against jsdom and Firebase Auth/Firestore/Storage Emulators — no production Firebase access or deployment):

| Check | Command | Result |
| --- | --- | --- |
| ESLint | `npm.cmd run lint` | **Passed** (0 errors, 0 warnings) |
| Unit & UI Tests | `npm.cmd test` | **Passed — 27 / 27** across 5 test files |
| Security Rules Emulator | `npm.cmd run test:rules` *(via `firebase.cmd emulators:exec`)* | **Passed — 8 / 8** ([securityRules.test.js](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/tests/rules/securityRules.test.js)) |
| Cloud Functions Emulator | `npm.cmd run test:functions` *(via `firebase.cmd emulators:exec`)* | **Passed — 15 / 15** (`functionsEmulator.test.js`: 11; [phase2FunctionsEmulator.test.js](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/tests/functions/phase2FunctionsEmulator.test.js): 4) |
| Production Build | `npm.cmd run build` | **Passed** (`vite build`, 2186 modules transformed) |

---

## 4. Remaining Risks & Notes

1. **Client Bundle Size:** Vite continues to emit the informational >500 kB chunk warning (`dist/assets/index-*.js` at `888.90 kB`); route-level lazy loading remains deferred.
2. **Legacy `students` & Historical Backfill:** Legacy `students` records remain preserved read-only without automatic migration into `users`.
3. **Manual Admin Re-publish / Un-lock Workflow:** By design (C-02), once `assignmentsPublished` is `true`, `handleSubmitLeaderPreferences` remains locked even if `isOpen` is toggled. Any future phase that needs multi-round preference windows must introduce an explicit Admin reset/new-round action rather than bypassing the post-publish lock.
4. **Deployment & Git Status:** Changes remain uncommitted on branch `phase-1-secure-foundation`, and nothing has been deployed to production Firebase.
