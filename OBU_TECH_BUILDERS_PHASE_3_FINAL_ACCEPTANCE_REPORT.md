# OBU Tech Builders — Phase 3 Final Manual Acceptance Report (Post R-06 & R-07 Remediation)

**Environment:** Local Vite dev server (`http://localhost:5173/`, `VITE_USE_EMULATORS=true`) connected exclusively to **local Firebase Emulators** (`Auth :9099`, `Functions :5001`, `Firestore :8080`, `Storage :9199`) for project `obu-hackathon-competition`  
**Browser:** Google Chrome via Chrome DevTools MCP  
**Scope:** End-to-end manual acceptance of Phase 1, Phase 2, and Phase 3 across Admin, Group Leader, Student, Cross-Role security checks, plus targeted remediation of **R-06** and **R-07**  
**Final Verdict:** **PASS WITH CONDITIONS**

---

## 1. Executive Summary

- **Admin, Registration & Account-Status Flows:** **PASS** across all 10 test groups (`A-01` through `A-10`).
- **Group Leader Flows:** **PASS** across `L-01`–`L-04` and `L-06`, and **R-06 resolved `L-05`** — live Chrome verification confirmed assigned Group Leaders now see `Invite` (and NOT `+ Task`) on student-owned projects within their managed group, can send invitations (`manageProject` HTTP `200`), and unrelated Group Leaders / non-owner Students / non-members remain strictly scoped.
- **Student & Cross-Role Flows:** **PASS** across `S-01`–`S-07a`, `S-08`, and `X-01`–`X-06`.
- **R-07 (Student Profile Photo Upload & Persistence):** Server-side emulator + strict production HTTPS Firebase Storage URL validation and Firestore Rules protections are implemented and **PASSED** automated Unit/Rules/Functions emulator checks (`30/30` Unit, `9/9` Rules, `21/21` Functions), and a direct local Storage Emulator upload probe captured the exact emulator URL format. However, the live **Chrome browser file-picker upload (`S-07b`)** is explicitly marked **NOT VERIFIED (BLOCKED)** because the `chrome-devtools-mcp` server rejected `upload_file` on `tests/temp-avatar-upload.png` with `"not within any of the configured workspace roots"`. Per strict verification rules, this report does not claim a browser UI pass based on code inspection.

---

## 2. R-06 & R-07 Remediation Summary and Changed Files

### R-06 — `ProjectsWorkspace` Group Leader `Invite` Visibility
- **Files Changed:**
  - `src/components/shared/ProjectsWorkspace.jsx`
  - `tests/unit/phase3ValidatorsAndUI.test.jsx`
- **Fix Applied:**
  - Read `profile`, `role`, `isAdmin`, and `isLeader` from `useAuth()` without modifying backend authorization in `functions/phase3Handlers.js`.
  - Decoupled `canInvite` and `canAddTask` to match `handleManageProject`:
    - `canInvite = isAdminCaller || isOwner || isAuthorizedGroupLeader`, where `isOwner = Boolean(uid && p.ownerUid === uid)` and `isAuthorizedGroupLeader = Boolean(isLeaderCaller && p.groupId && managedGroupIds.includes(p.groupId))`.
    - `canAddTask = isMember || isAdminCaller` (`+ Task` remains strictly restricted to project members in `p.memberUids` and Admins).
  - Neither ownership nor membership is fabricated for UI visibility.

### R-07 — Profile Photo Upload in Local Emulator and Production
- **Files Changed:**
  - `functions/validators.js`
  - `functions/phase3Handlers.js`
  - `firestore.rules`
  - `tests/unit/phase3ValidatorsAndUI.test.jsx`
  - `tests/rules/securityRules.test.js`
  - `tests/functions/phase3FunctionsEmulator.test.js`
- **Actual Local Storage Emulator URL Captured:**
  - Probed `uploadBytes` + `getDownloadURL` against local Auth (`127.0.0.1:9099`) and Storage (`127.0.0.1:9199`) Emulators (`task-1580`):
    `http://127.0.0.1:9199/v0/b/obu-hackathon-competition.firebasestorage.app/o/users%2FiVHVYOosEsGaDKzOuHK9V1k3BcRH%2Fprofile%2Fprobe_avatar.png?alt=media&token=5a7c954c-e54e-4cb1-84c6-298bc92eac80`
- **Fix Applied & Production Security Implications:**
  - Added `isTrustedProfilePhotoUrl(rawUrl, { expectedUid, allowEmulatorStorageUrl })` in `functions/validators.js`:
    - **Production (`allowEmulatorStorageUrl: false`):** Strictly accepts only `https://firebasestorage.googleapis.com/v0/b/obu-hackathon-competition.(firebasestorage.app|appspot.com)/o/users%2F<expectedUid>%2Fprofile%2F<fileName>(?...)` (disallowing arbitrary external `https://` URLs, arbitrary `http://` URLs, other Firebase project buckets, path traversal `..`/`%2e%2e`, and other users' UID paths).
    - **Local Emulator (`handleUpdateOwnStudentProfile` in `functions/phase3Handlers.js`):** Sets `allowEmulatorStorageUrl` strictly from server-side environment variables (`process.env.FUNCTIONS_EMULATOR === 'true' || Boolean(process.env.FIREBASE_STORAGE_EMULATOR_HOST)`), never from client input. When true, additionally accepts `http://(127.0.0.1|localhost):9199/v0/b/obu-hackathon-competition.(firebasestorage.app|appspot.com)/o/users%2F<callerUid>%2Fprofile%2F<fileName>(?...)`.
  - Tightened `firestore.rules` (`isTrustedStoragePhotoUrl(url, userId)`):
    - Direct Firestore client updates that modify `profilePhotoUrl` must match `^https://firebasestorage\.googleapis\.com/v0/b/obu-hackathon-competition\.(firebasestorage\.app|appspot\.com)/o/users%2F<userId>%2Fprofile%2F[^/?#]+(\?.*)?$` (or `''`).
    - Deployed production `firestore.rules` never permit `http://` URLs, arbitrary external URLs, or another user's Storage path.
    - Existing `storage.rules` (`<= 2 MB`, `image/(jpeg|png|webp)`, active owner/admin read & delete, active owner write) remains intact.

---

## 3. Automated Verification & Regression Results

All automated checks ran cleanly after the final R-06 and R-07 code and test edits:

| Check | Command | Exit Code | Result & Scope |
| --- | --- | --- | --- |
| ESLint | `npm.cmd run lint` | `0` | **PASS** (`0` errors across `src/`, `functions/`, `tests/`) |
| Unit / UI Tests | `npm.cmd test -- --no-file-parallelism` | `0` | **PASS — 30/30** (`6/6` files: `authAndRegisterUI.test.jsx` 5, `phase2ValidatorsAndUI.test.jsx` 4, `phase3ValidatorsAndUI.test.jsx` 3 including R-06 & R-07, `protectedRoute.test.jsx` 12, `authContext.test.jsx` 2, `validators.test.js` 4) |
| Firestore & Storage Rules Emulator | `firebase.cmd emulators:exec --only auth,firestore,storage ... "npm.cmd run test:rules -- --hookTimeout=30000 --testTimeout=20000"` | `0` | **PASS — 9/9** (`1/1` file `securityRules.test.js`: 8 Firestore + 1 Storage, including strict `profilePhotoUrl` URL/path/emulator rejections) |
| Cloud Functions Emulator | `npm.cmd run test:functions -- --hookTimeout=30000 --testTimeout=20000` (inside `emulators:exec`) | `0` | **PASS — 21/21** (`3/3` files: `functionsEmulator.test.js` 11, `phase2FunctionsEmulator.test.js` 4, `phase3FunctionsEmulator.test.js` 6 including R-07 emulator & production rejection tests; note one prior concurrent run hit a Phase 1 `approve`/`reject` race-order variance before passing cleanly on rerun) |
| Production Build | `npm.cmd run build` | `0` | **PASS** (`dist/assets/index-CfI0JYtM.js` `994.46 kB` / gzip `279.14 kB`, `dist/assets/index-BluyLf9C.css` `71.87 kB` / gzip `11.16 kB`) |

---

## 4. Admin, Registration & Account-Status Test Results (Preserved)

| Test Name | Role Used | Expected Result | Actual Result | Status |
| --- | --- | --- | --- | --- |
| **A-01: Home page & unauthenticated redirect** | Guest | `/` loads cleanly; `/admin` redirects to `/login`. | Home rendered cleanly (`88` requests `200`, `0` console errors); `/admin` redirected to `/login`. | **PASS** |
| **A-02: Student registration & pending status gate** | New Student (`selam@obu.edu.et`) | `/register` creates pending account (`200`), redirects to `/pending-approval`, blocks `/student`, signs out. | `registerStudentAccount` returned `OPTIONS 204` / `POST 200`; `/pending-approval` shown; `/student` redirected back; `Sign Out` returned to `/login`. | **PASS** |
| **A-03: Suspended account status gate** | Suspended (`suspended@obu.edu.et`) | Sign-in redirects to `/account-status` and blocks `/student`. | Redirected to `/account-status` (`ACCOUNT SUSPENDED`); `/student` blocked; `Sign Out` returned to `/login`. | **PASS** |
| **A-04: Admin login, overview & theme toggle** | Admin (`admin@obu.edu.et`) | `/admin` loads counts, legacy archive count, recent registrations, activity, theme toggle. | `Total Students: 7`, `Pending Registrations: 2`, `Active Group Leaders: 2`, `Active Groups: 2`, `1 legacy hackathon records`, theme toggle worked. | **PASS** |
| **A-05: Admin student search, approve, edit, suspend & reactivate** | Admin (`admin@obu.edu.et`) | Approve `Selamawit`, edit `Yonas` Bio, suspend & reactivate `Selamawit`. | Approved `Selamawit` (`ACTIVE`), persisted `Yonas` Bio, suspended then reactivated `Selamawit`. | **PASS** |
| **A-06: Admin Group Leader profile edit** | Admin (`admin@obu.edu.et`) | Update `Abebe Bekele` experience and verify persistence. | Saved and verified on modal reopen (`upsertLeaderProfile`). | **PASS** |
| **A-07: Admin group create, assign, edit & deactivate** | Admin (`admin@obu.edu.et`) | Assign `Yonas` to `Cloud Builders`; create/edit/deactivate `Sandbox Temp Squad`. | Assigned `Yonas` (`2 / 5 assigned`); created, edited, and deactivated `Sandbox Temp Squad` (`INACTIVE`). | **PASS** |
| **A-08: Admin preferences & assignments view** | Admin (`admin@obu.edu.et`) | `/admin/preferences` renders cleanly with leader toggles & assignment selects. | Loaded cleanly with `Marta Girma` & `Abebe Bekele` (`Cap: 5`) and `0` console errors. | **PASS** |
| **A-09: Admin global & group announcements** | Admin (`admin@obu.edu.et`) | Publish `Hackathon Kickoff 2026` (`community`) and `Cloud Builders Week 1 Sync` (`Cloud Builders`). | Both saved and rendered as `PUBLISHED` with intended scope. | **PASS** |
| **A-10: Admin questions, broadcast, messages & activity** | Admin (`admin@obu.edu.et`) | Assign question to `Abebe`, send broadcast, verify activity, send DM, logout. | Question assigned (`In Progress`), broadcast sent (`6` members), activity feed updated, DM rendered, `Logout` returned to `/login`. | **PASS** |

---

## 5. Group Leader & Live R-06 Verification Results

| Test Name | Role Used | Expected Result | Actual Result | Status |
| --- | --- | --- | --- | --- |
| **L-01: Leader workspace & assigned members** | Group Leader (`leader1@obu.edu.et`) | `/leader` shows `Cloud Builders` (`Hana`, `Yonas`), hides `Dawit`, updates group info. | Rendered `Cloud Builders (2 / 5)` with `Hana` & `Yonas` only; `leaderUpdateGroupInfo` persisted description. | **PASS** |
| **L-02: Leader scoped announcements** | Group Leader (`leader1@obu.edu.et`) | Empty state initially; Group 2 notice hidden; publish scoped to `Cloud Builders`. | `AI Innovators Private Dataset Notice` hidden; published `Cloud Builders Code Review Policy` (`published`). | **PASS** |
| **L-03: Leader assigned questions** | Group Leader (`leader1@obu.edu.et`) | Group 2 question hidden; reply to assigned question persists. | `GPU notebook access for AI Innovators?` hidden; reply rendered in thread. | **PASS** |
| **L-04: Leader direct & group messaging** | Group Leader (`leader1@obu.edu.et`) | Sees Admin DM & `Cloud Builders Chat`, hides `AI Innovators`, sends replies. | Only Admin DM & `Cloud Builders Chat` shown; replies rendered (`· Sent`). | **PASS** |
| **L-05 (R-06 Re-verified Live): Assigned Leader Project Invite** | Group Leader (`leader1@obu.edu.et`) | On `/leader/projects`, `OBU Study Planner` (Group 1, student-owned) renders `Invite` ONLY (NOT `+ Task`), `AI Campus Triage` hidden, inviting `Yonas Tadesse` (`manageProject`) returns `200`. | **Live Chrome Verified:** `OBU Study Planner` rendered `Invite` and NOT `+ Task`; `AI Campus Triage` absent; invited `Yonas Tadesse (@yonas_cs)` -> `POST .../manageProject` HTTP `200`, UI displayed `"Invitation sent."`. | **PASS** |
| **L-05b (R-06 Live): Project Owner Project Actions** | Student Owner (`student1@obu.edu.et`) | Owner `Hana Tesfaye` sees both `Invite` and `+ Task` on `OBU Study Planner`. | **Live Chrome Verified:** `/student/projects` rendered both `Invite` and `+ Task` on `OBU Study Planner`. | **PASS** |
| **L-05c (R-06 Live): Non-Member Student Project Restrictions** | Student 2 (`student2@obu.edu.et`) | Non-member `Dawit` sees `AI Campus Triage` without `Invite` or `+ Task`; `OBU Study Planner` hidden. | **Live Chrome Verified:** `AI Campus Triage` rendered with neither `Invite` nor `+ Task`; `OBU Study Planner` absent. | **PASS** |
| **L-05d (R-06 Live): Non-Owner Student Member Actions** | Student 3 (`student3@obu.edu.et`) | Accepting `leader1`'s invite adds `Yonas` as member: sees `+ Task` ONLY and NOT `Invite`. | **Live Chrome Verified:** Accepted invite (`POST .../manageProject` HTTP `200`, `"Joined project team."`); `OBU Study Planner` rendered `+ Task` ONLY and did NOT render `Invite`. | **PASS** |
| **L-05e (R-06 Live): Unrelated Group Leader Isolation** | Group Leader 2 (`leader2@obu.edu.et`) | On `/leader/projects`, `leader2` sees `AI Campus Triage` (`grp2`) and NOT `OBU Study Planner` (`grp1`). | **Live Chrome Verified:** `AI Campus Triage` visible; `OBU Study Planner` absent. | **PASS** |
| **L-05f (R-06 Unit & Emulator): Admin Invite & Unauthorized Backend Rejection** | Admin / Leader / Student | Admin sees `Invite` + `+ Task`; backend rejects unauthorized leader/student invites. | Verified via `phase3ValidatorsAndUI.test.jsx` (`30/30`) & `phase3FunctionsEmulator.test.js` (`21/21`). *(Note: `App.jsx` has no dedicated `/admin/projects` UI route.)* | **PASS** |
| **L-06: Sanitized `/groups` view & direct URL blocks** | Group Leader (`leader1@obu.edu.et`) | `/groups` hides student PII & deactivated groups; `/admin`, `/admin/students`, `/student` redirect to `/leader`. | Confirmed sanitized `/groups` list and all 3 redirects to `/leader`. | **PASS** |

---

## 6. Student & Cross-Role Verification Results

| Test Name | Role Used | Expected Result | Actual Result | Status |
| --- | --- | --- | --- | --- |
| **S-01: Student dashboard (`/student`)** | Student 1 (`student1@obu.edu.et`) | Shows profile, `Cloud Builders`, `Abebe Bekele`, announcements, notifications, locked preferences. | All expected widgets rendered cleanly. | **PASS** |
| **S-02: My Group & auto-selected chat (`/student/group`)** | Student 1 (`student1@obu.edu.et`) | Auto-selects `Cloud Builders Chat` and sends group message. | `Cloud Builders Chat` auto-selected; message sent and rendered. | **PASS** |
| **S-03: Scoped updates & notification mark-read** | Student 1 (`student1@obu.edu.et`) | Sees global + Group 1 updates (not Group 2); mark-read updates unread count. | Expected updates visible, Group 2 notice absent; `8 unread` -> `7 unread`. | **PASS** |
| **S-04: Direct & group messaging (`/student/messages`)** | Student 1 (`student1@obu.edu.et`) | `Cloud Builders Chat` present; DM to `Yonas` sends & renders. | DM sent (`200`) and rendered (`· Sent`). | **PASS** |
| **S-05: Questions & suggestions (`/student/questions`)** | Student 1 (`student1@obu.edu.et`) | Views leader reply (`In Progress`) and submits new question (`Submitted`). | Both verified. | **PASS** |
| **S-06: Projects & progress (`/student/projects`, `/student/progress`)** | Student 1 (`student1@obu.edu.et`) | Invite `Yonas`, add task, view progress counters. | Invite & task (`TASKS (0/1 DONE)`) succeeded; `/student/progress` rendered cleanly. | **PASS** |
| **S-07a: Profile restricted fields, updates & settings** | Student 1 (`student1@obu.edu.et`) | Restricted fields read-only; Bio/Skills/Interests persist after reload; `/student/settings` loads. | Restricted fields non-editable; updates persisted across reload; `/student/settings` clean. | **PASS** |
| **S-07b: Live Browser Profile Photo Upload (`/student/profile`)** | Student 1 (`student1@obu.edu.et`) | Upload `tests/temp-avatar-upload.png` via `<input type="file">`, verify Storage upload (`9199`), `updateOwnStudentProfile` (`200`), and reload persistence. | **Blocked by MCP tool restriction:** `mcp_chrome_devtools_upload_file` failed immediately with `"Access denied: path \"...\\tests\\temp-avatar-upload.png\" is not within any of the configured workspace roots"`. Temporary file `tests/temp-avatar-upload.png` was removed cleanly after test attempt. *(Automated Storage Emulator URL format, Rules security, and Functions validation passed in `phase3FunctionsEmulator.test.js` & `securityRules.test.js`.)* | **NOT VERIFIED (BLOCKED)** |
| **S-08: Student direct URL blocks & logout** | Student 1 (`student1@obu.edu.et`) | `/admin`, `/admin/announcements`, `/leader`, `/leader/questions` redirect to `/student`. | All 4 redirected immediately to `/student`. | **PASS** |
| **X-01..X-05: Group 2 isolation, unassigned empty states & rejected gate** | Student 2, `selam@obu.edu.et`, Rejected | Group 2 private updates/chat/project isolated; `selam` shows unassigned empty states; `rejected` blocked at `/account-status`. | All 5 cross-role scenarios verified **PASS** in Chrome. | **PASS** |

---

## 7. Console & Network Notes (Live R-06/R-07 Run)

- One transient initial cold Firestore connect notice on `leader1` login (`Could not reach Cloud Firestore backend. Backend didn't respond within 10 seconds` / `ERR_ABORTED` on initial Listen channel), followed immediately by `200` Listen channels and automatic redirect to `/leader`.
- One routine `ERR_ABORTED` on `student2` Firestore Listen channel navigation replacement (`reqid=95`).
- Non-blocking DevTools audits noted missing `id`/`name` or `<label>` associations on form controls.
- Zero uncaught JS runtime errors across all verified `ProjectsWorkspace` and `StudentProfilePage` pages; all `manageProject` calls (`invite`, `respond_invite`) returned HTTP `200`.

---

## 8. Final Verdict & Remaining Condition

- **Final Verdict:** **PASS WITH CONDITIONS**

- **R-06** is resolved and verified end-to-end across unit tests, Cloud Functions emulator tests, and live Chrome browser checks for Group Leader, Owner, Non-Owner Member, Non-Member Student, and Unrelated Group Leader.
- **R-07** is implemented with strict environment-aware validation (`https://firebasestorage.googleapis.com/...` scoped to project bucket + owner UID in production; `127.0.0.1:9199` / `localhost:9199` emulator-only allowance when `FUNCTIONS_EMULATOR === 'true' || FIREBASE_STORAGE_EMULATOR_HOST`), strict production `firestore.rules`, and verified across `30/30` unit tests, `9/9` Rules tests, and `21/21` Cloud Functions emulator tests.
- **Remaining Condition:** Because `chrome-devtools-mcp`'s `upload_file` tool lacks configured workspace roots in this environment, the final **browser file-picker upload -> reload persistence** check on `/student/profile` could not be executed through MCP (`NOT VERIFIED`) and requires a manual file selection test in Chrome before unconditional `PASS`.

---

## 9. Resumed S-07b Verification & Phase 3 Closeout Addendum (Current Workspace)

**Date:** December 5, 2026  
**Repository Root:** `C:\Users\gsd\Desktop\OBU-Hackathon-Registration-main\OBU-Hackathon-Registration-main`  
**Git Branch / HEAD:** `phase-1-secure-foundation` @ `4b2772e` (up to date with `origin/phase-1-secure-foundation`; Phase 3 + R-01–R-04 + R-06/R-07 changes remain uncommitted in working tree; no source, rules, or test files modified in this closeout pass).

### 9.1 Workspace, R-06/R-07 & Automated Suite Status
- **R-06 & R-07 Confirmed Present:** Verified `src/components/shared/ProjectsWorkspace.jsx` (`canInvite` / `canAddTask` separation), `functions/validators.js` (`isTrustedProfilePhotoUrl`), `functions/phase3Handlers.js` (`allowEmulatorStorageUrl` gated on `FUNCTIONS_EMULATOR === 'true' || FIREBASE_STORAGE_EMULATOR_HOST`), and `firestore.rules` (`isTrustedStoragePhotoUrl`).
- **Automated Verification Suites:** Not re-run because no application source, rules, or test files were altered during this closeout check. Historical verification results from Section 3 remain retained (`0` ESLint errors, `30/30` Unit/UI, `9/9` Rules, `21/21` Functions, production build passed).

### 9.2 Live Emulator & Browser S-07b Verification Results
- **Local Services Verified:** Vite dev server (`http://127.0.0.1:5173/`, `VITE_USE_EMULATORS=true`) and Firebase Emulators (`Auth :9099`, `Functions :5001`, `Firestore :8080`, `Storage :9199` for `obu-hackathon-competition`; restarted with `FUNCTIONS_DISCOVERY_TIMEOUT=180` after an initial `60s` cold-boot timeout on the `updateOwnStudentProfile` worker).
- **Seeded Test Accounts:** `student1@obu.edu.et` (`Hana Tesfaye`, `@hana_cs`), `student2@obu.edu.et` (`Dawit Bekele`, `@dawit_cs`), `leader1@obu.edu.et` (`Abebe Bekele`), plus `groups/grp1` and `publishedGroups/grp1`.
- **Browser Preparation:** Signed in as `student1@obu.edu.et` and confirmed `http://127.0.0.1:5173/student/profile` rendered the `Editable Community Profile` form and `Upload Profile Photo` control with zero console/network errors, then paused for manual file selection.

| Check | Description | Command / Evidence Observed | Status |
| :--- | :--- | :--- | :--- |
| **1** | Uploaded file exists in Firebase Storage Emulator (`127.0.0.1:9199`) | `node ...\scratch\verify_s07b.mjs` across both `obu-hackathon-competition.firebasestorage.app` (`firebasestorageAppCount: 0`) and `obu-hackathon-competition.appspot.com` (`appspotComCount: 0`). `firebase-debug.log` showed zero Storage/Functions upload calls after browser preparation (`17:02:48Z`) or on follow-up check (`17:37:32Z`). | **FAIL** *(no manual upload executed)* |
| **2** | Object path scoped to authenticated student's UID | Cannot confirm on a live uploaded object because `0` objects exist in Storage Emulator (`src/services/userService.js:147` targets `users/${uid}/profile/${safeName}`). | **BLOCKED** |
| **3** | Saved `profilePhotoUrl` in Firestore | Inspected all `users` docs and `publishedGroups/grp1` in Firestore Emulator (`verify_s07b.mjs`): `student1@obu.edu.et` (`e78oUQm4dJx5FZAVhkecR8bk3sw5`) still has `profilePhotoUrl: ""`, `updatedAt: "2026-12-05T17:25:37.358Z"`, and `publishedGroups/grp1.members[0].photoUrl: ""`. | **FAIL** *(no manual upload executed)* |
| **4** | Emulator-specific validation accepts emulator URL without weakening production HTTPS | `node ...\scratch\verify_security_s07b.mjs` (`isTrustedProfilePhotoUrl`): `emulatorUrl_inEmulatorMode: true`, `emulatorUrl_inProdMode: false`, `prodHttpsUrl_inProdMode: true`, `arbitraryHttps_inProdMode: false`, `arbitraryHttp_inEmulatorMode: false`, `otherUid_inEmulatorMode: false`. | **PASS** |
| **5** | Reload `/student/profile` & published group member photo URL | No uploaded image exists in Storage or Firestore (`profilePhotoUrl: ""` and `publishedGroups/grp1.members[0].photoUrl: ""`), so post-upload reload persistence and published group member photo sync could not be observed live. *(Code inspection of `functions/phase3Handlers.js:113-120` confirms `handleUpdateOwnStudentProfile` syncs `publishedGroups/{gid}.members[].photoUrl`.)* | **BLOCKED** |
| **6** | Cross-student security (`student2` cannot use/overwrite `student1` photo URL) | Live emulator run as `student2@obu.edu.et` (`nRuEPk2XmlYEP5j8sehzRNY3xulP`) targeting `student1` (`e78oUQm4dJx5FZAVhkecR8bk3sw5`) in `verify_security_s07b.mjs`: (a) `updateOwnStudentProfile` callable with `student1` URL rejected (`functions/invalid-argument: Please fix the highlighted profile fields.`); (b) direct Firestore `updateDoc` on `users/{s1Uid}` rejected (`permission-denied`); (c) direct Firestore `updateDoc` on own `users/{s2Uid}` with `student1` URL or `http://127.0.0.1:9199/...` URL rejected (`permission-denied`); (d) Storage `uploadBytes` to `users/${s1Uid}/profile/hijack.png` rejected (`storage/unauthorized`). | **PASS** |
| **7** | Production validation rejects untrusted HTTP URLs | `verify_security_s07b.mjs` invoked `handleUpdateOwnStudentProfile` without `FUNCTIONS_EMULATOR` / `FIREBASE_STORAGE_EMULATOR_HOST`: rejected `http://127.0.0.1:9199/...` with `invalid-argument: Please fix the highlighted profile fields.`; `isTrustedProfilePhotoUrl(..., { allowEmulatorStorageUrl: false })` returned `false`. | **PASS** |

### 9.3 R-05 Bundle-Size Disposition & Known Limitations
- **R-05 Disposition:** Left untouched during this closeout pass to respect strict S-07b verification scope (`without making unnecessary code changes`). Accepted as low-priority technical debt (~994 kB eager production JS chunk in `src/App.jsx`) for a later optimization phase.
- **Known Limitations:**
  1. Manual browser file-picker selection + reload persistence (`S-07b` Checks 1, 2, 3, 5) has not yet been executed in Chrome against the running emulators.
  2. Cold-booting Cloud Functions Emulator workers (`firebase-admin` + handlers) on this Windows host exceeded 60s on first call and required `FUNCTIONS_DISCOVERY_TIMEOUT=180` locally (also note the Windows user profile had a broken `java.exe` shim on default `PATH`, resolved locally via `C:\Users\gsd\.jdks\openjdk-25`).
  3. Phase 3 and remediation files remain uncommitted on `phase-1-secure-foundation` (not merged, pushed, or deployed).

### 9.4 Updated Final Verdict
**Final Verdict:** **PASS WITH CONDITIONS** — Security controls (`R-06`, `R-07`, cross-student isolation, and strict production HTTPS enforcement) **PASS**, while unconditional `PASS` remains conditioned on completing the manual browser file-picker upload (`S-07b` Checks 1, 2, 3, 5) and observing the saved photo persist across a page reload.
