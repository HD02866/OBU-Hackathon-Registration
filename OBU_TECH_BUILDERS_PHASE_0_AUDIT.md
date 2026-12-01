# OBU Tech Builders — Phase 0: Existing Project Inspection & Upgrade Architecture

**Project:** OBU Hackathon Registration → **OBU Tech Builders** (*Community Collaboration & Student Management Platform*)  
**Organization:** Computer Science Student Community, Oda Bultum University (OBU)  
**Mission:** *"Learn. Build. Share. Innovate. Grow."*  
**Inspection Scope:** Strictly read-only audit of the existing repository prior to any architectural or feature changes.  
**Report Date:** December 1, 2026

---

## 1. Executive Summary

The existing codebase is a compact, single-purpose React + Vite + Firebase web application designed for **OBU Hackathon** student registration and administration. It provides three routes: a public student registration form (`/`), an administrator login screen (`/admin`), and a protected real-time admin dashboard (`/dashboard`) supporting search, department/year filtering, sorting, pagination, student record editing/deletion, and `.xlsx` Excel export.

While the UI is visually polished (Tailwind CSS v4, Framer Motion animations, Lucide icons) and the code is modular enough to serve as a starting point, **the codebase is not production-safe in its current state** and cannot support a multi-role community platform without foundational security, data model, and architectural upgrades.

### Key Audit Highlights
1. **Critical Authentication & Authorization Flaws:** Hardcoded admin credentials, a client-callable admin account seeding/password-reset routine (`seedAdminAccount()` / `ensureAdminExists()`), client-side self-assignment of `role: 'admin'` in Firestore, and email-based admin bypasses in `onAuthChange()` and `loginAdmin()`.
2. **Missing Infrastructure-as-Code for Firebase Security:** There are no `firestore.rules`, `storage.rules`, `firestore.indexes.json`, `firebase.json`, or `.firebaserc` files in the repository, and no Cloud Functions (`functions/`). Authorization is enforced largely in React UI components (`ProtectedRoute`) and client code.
3. **PII Exposure & Data Integrity Risks in Registration:** Unauthenticated clients query the `students` collection directly (`checkDuplicateStudent`) to verify uniqueness, without input normalization (`trim`/`toLowerCase`) or server-side enforcement.
4. **Single-Entity Data Model:** Only two Firestore collections are used (`students` and `users`), which must be expanded cleanly into a role-isolated, community-oriented schema for **OBU Tech Builders** (Admins, Group Leaders, and Students).
5. **Maintainability & UX Gaps:** Duplicate department/year constants across multiple files, leftover Vite template files/assets, a missing CSS keyframe class (`.glow-tr`), unmounted modal exit animations, and an admin dashboard that renders `DarkModeToggle` while hardcoding dark surfaces.

---

## 2. Current Project Architecture

The application is a client-rendered **Single-Page Application (SPA)** built with React 19 and Vite 8, talking directly to Firebase Authentication and Cloud Firestore from the browser (no custom backend server or Cloud Functions).

```text
Browser (React 19 SPA + React Router v7)
 ├── "/"            -> RegistrationPage (Public)       --> Firestore: students (query + addDoc)
 ├── "/admin"       -> AdminLoginPage (Public)         --> Firebase Auth + Firestore: users/{uid}
 └── "/dashboard"   -> ProtectedRoute (isAdmin check)
                        └── DashboardPage              --> Firestore: students (onSnapshot, updateDoc, deleteDoc)
                                                       --> SheetJS (xlsx) + file-saver (Excel export)
```

### Runtime & Configuration Overview
- **Entry & Providers:** [src/main.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/main.jsx) mounts `StrictMode`, `BrowserRouter`, and `AuthProvider` ([src/contexts/AuthContext.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/contexts/AuthContext.jsx)).
- **Theme State:** [src/App.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/App.jsx) manages `darkMode` state persisted in `localStorage` (`obu-dark-mode`, defaulting to `true`) and toggles the `dark` class on `document.documentElement`.
- **Build Configuration:** [vite.config.js](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/vite.config.js) enables `@vitejs/plugin-react` and `@tailwindcss/vite`. No `base` path, proxy, or environment prefix customization is configured.
- **Lint Configuration:** [eslint.config.js](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/eslint.config.js) uses ESLint 9 flat config with `@eslint/js`, `eslint-plugin-react-hooks`, and `eslint-plugin-react-refresh`, plus `no-unused-vars` ignoring `^[A-Z_]`.
- **Environment Configuration:** No `.env`, `.env.local`, or `.env.example` exists. Firebase configuration is hardcoded directly in [src/firebase/config.js](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/firebase/config.js).
- **Documentation:** [README.md](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/README.md) is still the default Vite React template README and does not document setup, Firebase rules, or deployment.

### Dependencies ([package.json](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/package.json))
| Category | Package | Version | Usage Status |
| :--- | :--- | :--- | :--- |
| Core UI | `react`, `react-dom` | `^19.2.4` | Active |
| Routing | `react-router-dom` | `^7.14.0` | Active |
| Styling | `tailwindcss`, `@tailwindcss/vite` | `^4.2.2` | Active |
| Styling (PostCSS) | `autoprefixer`, `postcss` | `^10.4.27`, `^8.5.9` | Dev-installed, unused alongside `@tailwindcss/vite` |
| Animation / Icons | `framer-motion`, `lucide-react` | `^12.38.0`, `^1.8.0` | Active |
| Backend SDK | `firebase` | `^12.11.0` | Active (Auth + Firestore) |
| Export | `xlsx`, `file-saver` | `^0.18.5`, `^2.0.5` | Active in `DashboardPage.jsx` |
| Deployment | `gh-pages` | `^6.3.0` | Unused (`deploy` script missing in `package.json`) |
| Linting / Types | `eslint`, `@types/react`, `@types/react-dom`, `globals` | `^9.39.4`, `^19.2.x`, `^17.4.0` | Dev tooling |

---

## 3. Complete Project Structure

All files present in the workspace (excluding `node_modules/`):

```text
OBU-Hackathon-Registration-main/
├── .gitignore
├── eslint.config.js
├── index.html
├── package.json
├── package-lock.json
├── README.md
├── vite.config.js
├── public/
│   ├── favicon.svg
│   └── icons.svg                       # Unused Vite starter asset
└── src/
    ├── App.css                         # Empty placeholder (not imported)
    ├── App.jsx                         # Root router + darkMode state
    ├── index.css                       # Tailwind v4 + Inter font + glow keyframes + scrollbar
    ├── main.jsx                        # React root + BrowserRouter + AuthProvider
    ├── assets/
    │   ├── hero.png                    # Unused Vite starter asset
    │   ├── react.svg                   # Unused Vite starter asset
    │   └── vite.svg                    # Unused Vite starter asset
    ├── components/
    │   ├── BackgroundDecor.jsx         # Animated radial glows, corner brackets, grid
    │   ├── DarkModeToggle.jsx          # Floating or inline theme toggle button
    │   ├── ProtectedRoute.jsx          # Admin route guard
    │   └── dashboard/
    │       ├── DeleteModal.jsx         # Confirmation modal for student deletion
    │       ├── EditModal.jsx           # Modal form for editing student records
    │       └── StatsCard.jsx           # Metric summary card
    ├── contexts/
    │   └── AuthContext.jsx             # Global Firebase Auth + role state provider
    ├── firebase/
    │   ├── auth.js                     # Login, logout, role check, admin seeding
    │   ├── config.js                   # Firebase app/auth/firestore initialization
    │   └── db.js                       # Student CRUD + real-time subscription
    └── pages/
        ├── AdminLoginPage.jsx          # Admin login UI + auto-fix trigger
        ├── DashboardPage.jsx           # Admin dashboard (stats, filters, table, export)
        └── RegistrationPage.jsx        # Public student registration form
```

### Dead, Duplicated, Outdated, or Problematic Items Identified
- **Unused Template Files & Assets:** `src/App.css`, `src/assets/hero.png`, `src/assets/react.svg`, `src/assets/vite.svg`, `public/icons.svg`, and the default `README.md`.
- **Unused Dependencies / Scripts:** `gh-pages`, `autoprefixer`, and `postcss` in `package.json`; `getAllStudents()` in `src/firebase/db.js` is exported but never imported.
- **Unused Imports / Variables:** `useEffect` and `isAdmin` in `src/pages/AdminLoginPage.jsx`; `err` in `src/components/dashboard/EditModal.jsx`; unused `password` parameter in `seedAdminAccount(email, password)` in `src/firebase/auth.js`; unused `c.text` property in `StatsCard.jsx`.
- **Duplicated Code:**
  - `DEPARTMENTS` and `YEARS` option lists are duplicated across `RegistrationPage.jsx`, `EditModal.jsx`, and `DashboardPage.jsx`.
  - `InputWrapper` and `inputBase` styling helpers are duplicated between `RegistrationPage.jsx` and `AdminLoginPage.jsx` (and partially `EditModal.jsx`).
- **Broken / Incomplete CSS & UI Hooks:**
  - `BackgroundDecor.jsx` line 19 applies `glow-tr` when `type === 'auth'`, but `src/index.css` only defines `.glow-tl` and `.glow-br`.
  - `RegistrationPage.jsx` line 316 uses `group-hover:opacity-40` without a `group` class on its parent `<motion.button>`.
  - `index.html` metadata states `2025` while `RegistrationPage.jsx` and `AdminLoginPage.jsx` display `2026`.

---

## 4. Existing Features

| Feature | Location | Current Implementation |
| :--- | :--- | :--- |
| **Student Registration** | [RegistrationPage.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/pages/RegistrationPage.jsx), [db.js](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/firebase/db.js) | Public form collecting name, student ID, department, year, and email; checks Firestore for duplicate `studentId` or `email` before calling `addDoc`. |
| **Admin Login & Auto-Fix** | [AdminLoginPage.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/pages/AdminLoginPage.jsx), [auth.js](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/firebase/auth.js) | Email/password sign-in via Firebase Auth, role lookup in `users/{uid}`, and a UI recovery button (`seedAdminAccount`) on login errors. |
| **Route Protection** | [ProtectedRoute.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/components/ProtectedRoute.jsx), [AuthContext.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/contexts/AuthContext.jsx) | Waits for `onAuthStateChanged`, redirects to `/admin` if `role !== 'admin'`. |
| **Real-Time Student Table** | [DashboardPage.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/pages/DashboardPage.jsx) | Live Firestore `onSnapshot` stream, desktop table + mobile cards, 10 items per page. |
| **Stats Summary** | [StatsCard.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/components/dashboard/StatsCard.jsx) | Displays Total Registered plus per-department counts (CS, ECE, GIS, SE). |
| **Search, Filter & Sort** | [DashboardPage.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/pages/DashboardPage.jsx) | Client-side filtering by name/ID search, department, and year; sorting by any column. |
| **Student Edit & Delete** | [EditModal.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/components/dashboard/EditModal.jsx), [DeleteModal.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/components/dashboard/DeleteModal.jsx) | Updates `students/{id}` via `updateDoc` and deletes via `deleteDoc`. |
| **Excel Export** | [DashboardPage.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/pages/DashboardPage.jsx) | Converts filtered rows to an `.xlsx` sheet (`OBU_Hackathon_Students.xlsx`) using `xlsx` and `file-saver`. |
| **Dark/Light Mode Toggle** | [App.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/App.jsx), [DarkModeToggle.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/components/DarkModeToggle.jsx) | Persisted in `localStorage` and applied via `.dark` class on `<html>`. |

---

## 5. Authentication Audit

Inspection of [src/firebase/auth.js](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/firebase/auth.js), [src/contexts/AuthContext.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/contexts/AuthContext.jsx), [src/components/ProtectedRoute.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/components/ProtectedRoute.jsx), and [src/pages/AdminLoginPage.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/pages/AdminLoginPage.jsx) reveals **severe authentication vulnerabilities**:

1. **Hardcoded Admin Credentials in Client Bundle (`src/firebase/auth.js` lines 12–13, `AdminLoginPage.jsx` lines 76 & 190):**
   - Both the designated admin email and a weak default password are stored in plaintext constants (`ADMIN_EMAIL`, `ADMIN_PASSWORD`) in client JavaScript, meaning anyone inspecting the built bundle or source code can extract them.
   - `AdminLoginPage.jsx` line 190 even renders the hardcoded admin email and password directly in the browser UI inside the `"Account fixed!"` success banner.
2. **Client-Accessible Account Seeding & Weak Password Dictionary Attack (`src/firebase/auth.js` lines 21–56, 125–127):**
   - `ensureAdminExists()` is exposed publicly via `seedAdminAccount()` and wired to an unauthenticated button (`"Still can't login? Click here to auto-fix account"`) on `/admin`.
   - If the account does not exist, any unauthenticated visitor can trigger `createUserWithEmailAndPassword` to create the admin account and write `role: 'admin'` to `users/{uid}` in Firestore.
   - If the account exists, it iterates through a hardcoded array of 5 weak candidate passwords (`candidates` on line 37) and resets the password to `ADMIN_PASSWORD` via `updatePassword()`, effectively functioning as a client-side credential reset backdoor.
3. **Self-Assigned Admin Role from the Client (`src/firebase/auth.js` lines 25–29, 47, 71–74):**
   - `loginAdmin()` checks `if (email === ADMIN_EMAIL)` and executes `setDoc(doc(db, 'users', user.uid), { email, role: 'admin' }, { merge: true })` directly from the client.
   - If Firestore Security Rules permit client writes to `users/{uid}.role`, **any authenticated user could elevate themselves to `admin`**.
4. **Email-Based Authorization Bypass in `onAuthChange` (`src/firebase/auth.js` lines 107–111):**
   - `onAuthChange` short-circuits role verification if `firebaseUser.email === ADMIN_EMAIL`, returning `role: 'admin'` without verifying Firestore role claims or account active/disabled status.
5. **No Student Authentication or Session Lifecycle Controls:**
   - Students do not have Firebase Auth accounts (`registerStudent` only inserts a Firestore document), so there is no student login, email verification, password reset flow, or account deactivation/suspension enforcement.
   - Firebase Auth persistence uses the SDK default (`browserLocalPersistence`), and there is no inactivity timeout or custom-claim token refresh strategy.
6. **Stale Loading State Handling:**
   - `AuthContext` starts at `undefined` (`isLoading = true`) and relies on `onAuthChange`. In `onAuthChange` lines 115–117, Firestore lookup errors silently fall back to `role: null` without surfacing an error state to distinguish `"unauthorized"` from `"Firestore unreachable"`.

---

## 6. Firestore Database Audit

Inspection of [src/firebase/db.js](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/firebase/db.js) and [src/firebase/auth.js](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/firebase/auth.js):

### Existing Collections & Document Shapes
1. **`students`** (created by `registerStudent`):
   - `name`: `string`
   - `studentId`: `string`
   - `department`: `string` (one of 4 hardcoded values)
   - `year`: `string` (`1st Year`–`5th Year`)
   - `email`: `string`
   - `registeredAt`: Firestore `Timestamp` (`serverTimestamp()`)
   - `updatedAt`: Firestore `Timestamp` (`serverTimestamp()`, added only upon `updateStudent`)
2. **`users`** (written by `auth.js`):
   - Document ID: Firebase Auth `uid`
   - `email`: `string`
   - `role`: `string` (only `'admin'` currently written)
   - `createdAt`: ISO-8601 `string` (inconsistent with `serverTimestamp()` used in `students`)

### Operational & Query Pattern Findings
- **Duplicate Check Flaws (`checkDuplicateStudent`):**
  - Runs two sequential `getDocs` queries (`where('studentId', '==', studentId)` and `where('email', '==', email)`).
  - Performs no normalization (`trim()`, `toLowerCase()`, uppercase Student ID normalization), allowing `"obu/2021/cs/001"` and `"OBU/2021/CS/001"` or `"User@mail.com"` and `"user@mail.com"` to register as separate entries.
  - Subject to race conditions (TOCTOU): two concurrent submissions can both pass `checkDuplicateStudent` before either writes.
  - Requires unauthenticated client read access to `students` on the public `/` route.
- **Unbounded Queries & Client-Side Filtering:**
  - `subscribeToStudents` listens to the **entire** `students` collection (`orderBy('registeredAt', 'desc')`) without `.limit()`. While fine for small hackathons (<500 students), it does not scale for multi-year community membership, activities, or messages.
  - Filtering, search, and pagination in `DashboardPage.jsx` happen entirely in browser memory.
- **Missing `onSnapshot` Error Handler (`db.js` lines 57–63):**
  - `onSnapshot(q, callback)` omits the error callback. If Firestore rejects the read (e.g., `permission-denied`), `DashboardPage.jsx`'s `loading` spinner stays spinning indefinitely.
- **Edit Modal Bypasses Uniqueness:**
  - `EditModal.jsx` calls `updateStudent(student.id, form)` directly with no duplicate `studentId`/`email` check.
- **Timestamp Inconsistency:**
  - `students` uses `serverTimestamp()`, whereas `users.createdAt` uses client `new Date().toISOString()`.
- **No Index File in Repo:**
  - Current queries are single-field (`studentId`, `email`, `registeredAt`), requiring only automatic single-field indexes, so no `firestore.indexes.json` exists. Multi-field queries in OBU Tech Builders will require versioned composite indexes.

### Migration Strategy from Current Data
Existing `students` records represent historical hackathon registrants and should **not** be deleted or overwritten in place:
1. Preserve `students` as a legacy/archived collection (or tag records with `source: 'hackathon_2026'`).
2. During Phase 1/2, create a migration or import utility (run server-side by an Admin via Cloud Function or Admin SDK script) to convert eligible `students` records into pending `registrationRequests` or `users` profiles once auth accounts are provisioned, preserving `studentId`, `name`, `department`, `year`, and `email`.

---

## 7. Firebase Security Audit

### Critical Findings
1. **No Security Rules in Source Control:**
   - Neither `firestore.rules` nor `storage.rules` exists in the repository. Security rules are completely unmanaged by code review or CI/CD.
2. **UI-Only Authorization (`ProtectedRoute.jsx`):**
   - `ProtectedRoute` hides `/dashboard` in the browser if `!isAdmin`, but **frontend checks do not protect Firestore data**. Anyone using the public Firebase project config (`src/firebase/config.js`) can call the Firestore REST/Web SDK directly.
3. **Implicit Permissive Access Requirements of Current Client Code:**
   - Because `RegistrationPage.jsx` runs `getDocs(query(collection(db, 'students'), where(...)))` as an **unauthenticated user**, Firestore rules must currently allow unauthenticated `read`/`list` on `students` (exposing student names, IDs, and emails to anyone who queries `students`)—unless registration is currently broken under stricter rules.
   - Because `auth.js` writes `setDoc(doc(db, 'users', user.uid), { role: 'admin' })` from the client, Firestore rules must currently allow users to write their own `role` field—meaning any authenticated user could escalate privileges to `admin`.
   - Because `ensureAdminExists` calls `createUserWithEmailAndPassword` from the client, Firebase Auth Email/Password sign-up is enabled for anyone, without domain restriction or Admin SDK gating.
4. **No App Check or Server-Side Validation:**
   - No Cloud Functions validate payloads, enforce uniqueness transactions, enforce registration approval workflows, or write immutable audit logs.
   - No Firebase Storage rules exist yet (will be essential before allowing project attachments, avatars, or event media).

*(Note: In compliance with security hygiene, raw Firebase API keys/IDs and hardcoded credentials observed in `config.js`, `auth.js`, and `AdminLoginPage.jsx` are intentionally omitted from this report and must be rotated/removed.)*

---

## 8. UI/UX Audit

### Page-by-Page Assessment
1. **Registration Page ([RegistrationPage.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/pages/RegistrationPage.jsx)):**
   - **Strengths:** Clean centered glassmorphic card, clear iconography, loading/disabled button states, animated success/error banners, good mobile spacing.
   - **Issues / Gaps:** Tightly branded for `"OBU Hackathon 2026"` with 4 departments (`CS`, `ECE`, `GIS`, `SE`); no password/username/skills/bio fields needed for community accounts; `<select>` `<option>` tags hardcode `bg-gray-900 text-white`, which looks broken in light mode on browsers that style native `<option>` backgrounds; `TypewriterText` runs indefinitely without respecting `prefers-reduced-motion`; `group-hover:opacity-40` on the submit button has no `group` parent.
2. **Admin Login Page ([AdminLoginPage.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/pages/AdminLoginPage.jsx)):**
   - **Strengths:** Clean layout, password visibility toggle, friendly Firebase error mapping.
   - **Issues / Gaps:** Contains the unsafe `"auto-fix account"` button and exposes hardcoded credentials in the banner; only serves admins (needs a unified or role-aware login supporting Student/Group Leader/Admin + optional username login + `"Forgot password"`).
3. **Admin Dashboard ([DashboardPage.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/pages/DashboardPage.jsx)):**
   - **Strengths:** Responsive desktop table + mobile card fallback, live department counts, multi-filter + sort + pagination bar, Excel export.
   - **Issues / Gaps:**
     - **Broken Light Mode:** Renders `<DarkModeToggle />` but hardcodes `bg-[#04060b]`, `bg-gray-900/70`, `bg-gray-900/60`, `bg-gray-900/50`, and light text (`text-gray-200`, `text-white`), breaking contrast if light mode is selected.
     - **Hidden Table Actions:** Desktop edit/delete buttons use `opacity-0 group-hover:opacity-100` without `group-focus-within:opacity-100`, harming keyboard accessibility and touch laptops.
     - **No Navigation Shell:** No sidebar or multi-section navigation—cannot scale to Groups, Announcements, Messages, Projects, Activities, CMS, Reports, or Audit Logs.
     - **Modal Exit Animations:** `EditModal` and `DeleteModal` place `<AnimatePresence>` inside the conditionally rendered child instead of wrapping `{editTarget && ...}` in `DashboardPage.jsx`, so exit transitions never play.
     - **No Toast / Feedback on Update or Delete:** Closing the modal is the only feedback; no error handling UI if `logoutAdmin()` fails.
4. **Shared Components:**
   - [BackgroundDecor.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/components/BackgroundDecor.jsx): Visually attractive, though `glow-tr` is undefined in `index.css` and heavy `blur(100px)` layers can impact low-end mobile GPU performance.
   - [DarkModeToggle.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/components/DarkModeToggle.jsx): Clean and reusable.
   - [ProtectedRoute.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/components/ProtectedRoute.jsx): Good loading UX, but hardcoded to `isAdmin` only and dark-only background.

### Keep / Redesign / Remove Summary
- **Keep & Refine:** `DarkModeToggle`, `StatsCard` (extend for click/trend props), `BackgroundDecor` (fix `glow-tr` & add reduced-motion support), Tailwind v4 + Framer Motion + Lucide stack, SheetJS export logic (move to reusable export utility).
- **Redesign:** `ProtectedRoute` (support `allowedRoles` + `active` status check), `AuthContext` (custom claims + user profile listener), `RegistrationPage` (community registration request + public landing navigation), `AdminLoginPage` → unified `LoginPage`, `DashboardPage` → `AppShell` layout with role-based sidebar + modular feature pages, `EditModal`/`DeleteModal` (proper `AnimatePresence` + reusable `Modal` primitive).
- **Remove:** `seedAdminAccount` / `ensureAdminExists` and hardcoded admin credentials, `"Auto-fix account"` button, unused starter assets (`hero.png`, `react.svg`, `vite.svg`, `icons.svg`, `App.css`), and `2025` hackathon metadata.

---

## 9. Technical Problems and Risks

| Severity | Area | Finding | Risk / Impact |
| :--- | :--- | :--- | :--- |
| **Critical** | Auth / Client Code | Hardcoded admin credentials & public `seedAdminAccount()` button (`auth.js`, `AdminLoginPage.jsx`) | Complete admin account takeover by anyone inspecting client bundle or clicking the button. |
| **Critical** | Authorization | Client writes `role: 'admin'` to `users/{uid}` and bypasses Firestore check by email (`auth.js`) | Privilege escalation to full system admin if Firestore rules allow client role writes. |
| **Critical** | Firebase Infra | Missing `firestore.rules`, `storage.rules`, `firestore.indexes.json`, and Cloud Functions | No version-controlled server-side enforcement; database may be over-permissive or broken under rules. |
| **High** | Data Privacy | Unauthenticated `students` query for duplicate check (`db.js`) | Exposes student PII (names, IDs, emails) if `students` is readable publicly. |
| **High** | Data Integrity | No input normalization or atomic uniqueness check on `studentId`/`email` | Duplicate registrations via case/whitespace differences or concurrent requests. |
| **Medium** | Reliability | `subscribeToStudents` (`onSnapshot`) lacks an error callback | Infinite loading spinner on permission/network errors. |
| **Medium** | Stability | `JSON.parse(localStorage.getItem('obu-dark-mode'))` without `try/catch` (`App.jsx`) | App crash on startup if `localStorage` value is malformed. |
| **Medium** | UI / A11y | Dashboard hardcodes dark backgrounds despite `DarkModeToggle`; table actions hidden until hover; modal exit animations dead | Broken light mode on `/dashboard`; poor keyboard/touch accessibility. |
| **Low** | Maintainability | Duplicated constants/inputs, unused starter files, `2025` vs `2026` copy drift, missing `glow-tr` CSS | Developer confusion and inconsistent UI behavior. |

---

## 10. Reusable Components & Logic

| Asset | Current File | How to Reuse in OBU Tech Builders |
| :--- | :--- | :--- |
| Theme Toggle | [src/components/DarkModeToggle.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/components/DarkModeToggle.jsx) | Reuse directly inside the public navbar and authenticated `AppShell` header. |
| KPI Card | [src/components/dashboard/StatsCard.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/components/dashboard/StatsCard.jsx) | Generalize color tokens and reuse across Admin, Group Leader, and Student dashboards. |
| Ambient Background | [src/components/BackgroundDecor.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/components/BackgroundDecor.jsx) | Fix `.glow-tr` animation and reuse on public auth/landing views. |
| Auth Context Pattern | [src/contexts/AuthContext.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/contexts/AuthContext.jsx) | Evolve to track Firebase Auth user, Custom Claims (`role`), active status, and `users/{uid}` profile snapshot. |
| Route Guard Pattern | [src/components/ProtectedRoute.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/components/ProtectedRoute.jsx) | Generalize into `RoleGuard` (`allowedRoles={['admin', 'leader', 'student']}` + suspended account redirect). |
| Excel Export Logic | `exportExcel` in [DashboardPage.jsx](file:///c:/Users/mmm/Downloads/OBU-Hackathon-Registration-main/OBU-Hackathon-Registration-main/src/pages/DashboardPage.jsx) | Extract into `src/utils/exportExcel.js` for student rosters, group reports, and activity/contribution exports. |
| Modal & Form Styling | `EditModal.jsx`, `DeleteModal.jsx`, `RegistrationPage.jsx` | Extract shared `Modal`, `FormInput`, `FormSelect`, `Badge`, and `Pagination` UI primitives under `src/components/ui/`. |

---

## 11. Recommended Architecture

Keep the existing **React 19 + Vite + Tailwind CSS v4 + Framer Motion + Lucide + Firebase + SheetJS** stack, adding **Firebase Cloud Functions (v2 / Node.js)** and **Firebase Hosting / CLI configuration** (`firebase.json`, `firestore.rules`, `firestore.indexes.json`, `storage.rules`) to enforce security and multi-role workflows server-side.

### Proposed Directory Structure
```text
obu-tech-builders/
├── firebase.json
├── .firebaserc
├── firestore.rules
├── firestore.indexes.json
├── storage.rules
├── .env.example
├── functions/                          # Firebase Cloud Functions (server-side authority)
│   ├── package.json
│   └── src/
│       ├── index.ts                    # Exported triggers & callable functions
│       ├── auth/                       # Registration approval, username lookup, deactivation, role claims
│       ├── groups/                     # Group membership sync, leader isolation checks
│       ├── messaging/                  # Notification fan-out & conversation membership validation
│       └── audit/                      # Immutable admin/leader audit log writer
└── src/
    ├── config/                         # Constants (departments, years, roles, status enums)
    ├── firebase/                       # config.js (env-driven), auth.js, firestore.js, functions.js, storage.js
    ├── contexts/                       # AuthContext.jsx, ThemeContext.jsx, NotificationContext.jsx
    ├── hooks/                          # usePagination, useRealtimeQuery, usePermissions
    ├── utils/                          # exportExcel.js, formatters.js, validators.js
    ├── components/
    │   ├── ui/                         # Button, Input, Select, Modal, ConfirmDialog, Badge, EmptyState, Pagination, Toast
    │   ├── layout/                     # PublicNavbar, PublicFooter, AppShell, Sidebar, Topbar
    │   ├── guards/                     # ProtectedRoute (role + status aware)
    │   └── shared/                     # BackgroundDecor, DarkModeToggle, StatsCard, UserAvatar
    ├── features/
    │   ├── public/                     # Landing, About, Events, Projects showcase, FAQ, Registration request
    │   ├── auth/                       # Unified Login (email or username), Pending/Suspended screens, Password Reset
    │   ├── students/                   # Student directory, profile editor, status toggle, approval queue
    │   ├── groups/                     # Group CRUD, member assignment, leader assignment, group workspace
    │   ├── announcements/              # Global & group announcements feed + editor
    │   ├── notifications/              # Notification bell, unread badge, mark-as-read center
    │   ├── messaging/                  # 1:1 private DM + group chat rooms
    │   ├── questions/                  # Q&A / Suggestions board, status tags, official replies
    │   ├── projects/                   # Project hub, team roster, task board (Kanban/list)
    │   ├── activities/                 # Events, activity logs, contribution points & leaderboard
    │   ├── cms/                        # Public website contentPages editor (Hero, Mission, Tracks, FAQ)
    │   ├── reports/                    # Analytics charts/KPIs + Excel/CSV exports
    │   └── audit/                      # Admin audit log viewer
    └── pages/                          # Thin route wrappers composing feature views
```

### Routing Map
- **Public Routes:** `/` (Home / Mission / Tracks / Featured Projects / Events), `/about`, `/events`, `/projects`, `/register` (Registration Request), `/login` (Unified Sign-In; `/admin` redirects cleanly to `/login` for backwards compatibility), `/pending-approval`, `/suspended`.
- **Authenticated App Routes (inside `AppShell`):**
  - `/app` → Role-based redirect (`/app/admin`, `/app/leader`, or `/app/student`)
  - `/app/admin/*` → Admin Overview, Registration Approvals, Students, Groups, Announcements, Projects & Tasks, Questions/Suggestions, Activities/Contributions, Events, CMS, Reports, Audit Logs, Messages, Notifications, Profile.
  - `/app/leader/*` → Leader Overview, Assigned Group(s) Members, Group Chat, Group Projects & Tasks, Group Activities & Contributions, Group Announcements, Messages, Notifications, Profile.
  - `/app/student/*` → Student Overview, My Group(s), Group Chat, Projects & Tasks, Activities & Contributions, Announcements, Questions & Suggestions, Messages, Notifications, Profile.

---

## 12. Proposed Database Structure

All timestamps should standardize on Firestore `serverTimestamp()`. Normalized lowercase copies (e.g., `emailLower`, `studentIdUpper`, `usernameLower`) should be stored for reliable uniqueness checks and queries.

| Collection | Purpose | Key Fields |
| :--- | :--- | :--- |
| **`users/{uid}`** | Canonical community profile (mirrors Firebase Auth `uid`) | `uid`, `name`, `username`, `usernameLower`, `studentId`, `studentIdUpper`, `email`, `emailLower`, `department`, `year`, `role` (`'admin' \| 'leader' \| 'student'`), `status` (`'active' \| 'suspended' \| 'deactivated'`), `bio`, `skills[]`, `avatarUrl`, `groupIds[]`, `managedGroupIds[]`, `contributionPoints`, `createdAt`, `updatedAt`, `lastLoginAt` |
| **`usernames/{usernameLower}`** | Public/server-managed lookup index preventing duplicate usernames & enabling username login via Cloud Function | `uid`, `createdAt` |
| **`registrationRequests/{requestId}`** | Pending/reviewed applications from `/register` before account creation | `name`, `studentId`, `studentIdUpper`, `email`, `emailLower`, `username`, `usernameLower`, `department`, `year`, `motivation`, `skills[]`, `status` (`'pending' \| 'approved' \| 'rejected'`), `reviewedBy`, `reviewedAt`, `rejectionReason`, `createdAt` |
| **`groups/{groupId}`** | Technical tracks or study/project squads (e.g., Web, AI/ML, Systems) | `name`, `slug`, `description`, `track`, `leaderIds[]`, `memberCount`, `maxMembers`, `status` (`'active' \| 'archived'`), `createdBy`, `createdAt`, `updatedAt` |
| **`groupMemberships/{groupId}_{uid}`** | Deterministic join records (prevents duplicate membership & enables clean rules) | `groupId`, `userId`, `roleInGroup` (`'leader' \| 'member'`), `status` (`'active' \| 'removed'`), `joinedAt`, `addedBy` |
| **`announcements/{announcementId}`** | Global or group-scoped announcements | `title`, `body`, `scope` (`'global' \| 'group'`), `groupId` (`null` if global), `priority` (`'normal' \| 'important' \| 'urgent'`), `pinned`, `authorId`, `authorName`, `authorRole`, `publishedAt`, `updatedAt` |
| **`conversations/{conversationId}`** | Metadata for 1:1 DMs (`dm_{minUid}_{maxUid}`) and Group Chats (`group_{groupId}`) | `type` (`'dm' \| 'group'`), `groupId` (`null` for DM), `participantIds[]`, `lastMessageText`, `lastMessageAt`, `lastSenderId`, `unreadCounts` (map `uid -> number`), `createdAt` |
| **`conversations/{conversationId}/messages/{messageId}`** | Subcollection for scalable real-time chat messages | `conversationId`, `senderId`, `senderName`, `senderRole`, `body`, `attachments[]`, `editedAt`, `deletedAt`, `createdAt` |
| **`notifications/{notificationId}`** | Per-user alert feed (approvals, tasks, announcements, replies, DMs) | `recipientId`, `type`, `title`, `body`, `link`, `entityType`, `entityId`, `read`, `readAt`, `createdAt` |
| **`questions/{questionId}`** | Community Q&A and suggestions board | `type` (`'question' \| 'suggestion'`), `title`, `body`, `category`, `groupId` (optional), `authorId`, `authorName`, `status` (`'open' \| 'answered' \| 'under_review' \| 'planned' \| 'closed'`), `upvotesCount`, `repliesCount`, `createdAt`, `updatedAt` |
| **`questions/{questionId}/replies/{replyId}`** | Answers and admin/leader responses | `authorId`, `authorName`, `authorRole`, `body`, `isOfficial`, `createdAt` |
| **`projects/{projectId}`** | Collaborative community or group software projects | `title`, `description`, `groupId` (optional), `techStack[]`, `repoUrl`, `demoUrl`, `status` (`'proposed' \| 'active' \| 'completed' \| 'archived'`), `featuredOnPublicSite`, `leadId`, `createdBy`, `createdAt`, `updatedAt` |
| **`projectMemberships/{projectId}_{uid}`** | Project team assignments & roles | `projectId`, `userId`, `roleInProject`, `joinedAt`, `addedBy` |
| **`tasks/{taskId}`** | Action items tied to projects or groups | `projectId`, `groupId`, `title`, `description`, `assigneeId`, `createdBy`, `status` (`'todo' \| 'in_progress' \| 'review' \| 'done'`), `priority` (`'low' \| 'medium' \| 'high'`), `dueDate`, `completedAt`, `createdAt`, `updatedAt` |
| **`events/{eventId}`** | Workshops, study jams, hackathons, meetups | `title`, `description`, `eventType`, `location`, `startsAt`, `endsAt`, `groupId` (optional), `isPublic`, `rsvpCount`, `createdBy`, `createdAt` |
| **`activities/{activityId}`** | Verifiable student activities & contribution tracking ledger | `userId`, `groupId` (optional), `projectId` (optional), `eventId` (optional), `type` (`'task_completed' \| 'workshop_attended' \| 'project_commit' \| 'mentoring' \| 'event_organized'`), `title`, `description`, `points`, `status` (`'pending' \| 'verified' \| 'rejected'`), `verifiedBy`, `verifiedAt`, `createdAt` |
| **`contentPages/{pageId}`** | CMS documents powering public pages (`home`, `about`, `tracks`, `faq`) | `slug`, `title`, `sections` (structured JSON blocks), `published`, `updatedBy`, `updatedAt` |
| **`auditLogs/{logId}`** | Immutable security & governance log (Cloud Functions write-only) | `actorId`, `actorEmail`, `actorRole`, `action` (e.g. `'USER_APPROVED'`, `'ROLE_CHANGED'`), `targetType`, `targetId`, `before`, `after`, `metadata`, `createdAt` |

### Why Subcollections & Deterministic IDs Matter
- Storing `messages` as a subcollection under `conversations/{id}/messages` avoids the 1 MB Firestore document size limit and allows paginated `limitToLast(30)` real-time listeners.
- Using deterministic IDs (`{groupId}_{uid}` for `groupMemberships`, `{projectId}_{uid}` for `projectMemberships`, `dm_{uidA}_{uidB}` for DMs) guarantees uniqueness without extra query round-trips and makes Firestore Security Rules simple (`exists(/databases/$(database)/documents/groupMemberships/$(groupId + '_' + request.auth.uid))`).
- Keeping `groupIds[]` and `managedGroupIds[]` (or Custom Claims) synchronized via Cloud Functions lets security rules evaluate group isolation in $O(1)$ document reads.

---

## 13. Proposed Permission Matrix

| Resource / Action | Public (Guest) | Student (`active`) | Group Leader (`active`) | Admin (`active`) |
| :--- | :---: | :---: | :---: | :---: |
| **Public Site (`contentPages`, public `events`, featured `projects`)** | Read | Read | Read | Read / Write |
| **Submit `registrationRequests`** | Create (Cloud Fn) | — | — | Read / Approve / Reject |
| **`users` Directory (non-sensitive profile fields)** | — | Read active | Read active | Read / Update / Deactivate |
| **Own `users/{uid}` Profile (bio, skills, avatar — NOT role/status)** | — | Read / Update own | Read / Update own | Read / Update any |
| **Assign `role` / `status` (`admin` / `leader` / `student`)** | — | — | — | Admin via Cloud Fn only |
| **`groups` & `groupMemberships`** | — | Read joined/public | Manage assigned group(s) only | Full CRUD all groups |
| **`announcements` (Global)** | — | Read | Read | Full CRUD |
| **`announcements` (Group-scoped)** | — | Read own group(s) | CRUD assigned group(s) | Full CRUD |
| **`conversations` & `messages` (DM)** | — | Read/Write if participant | Read/Write if participant | Read/Write if participant |
| **`conversations` & `messages` (Group Chat)** | — | Read/Write if group member | Read/Write/Moderate assigned group | Read/Write/Moderate |
| **`notifications`** | — | Read / Mark-read own | Read / Mark-read own | Read / Mark-read own (+ system send) |
| **`questions` & `replies`** | — | Create / Read / Edit own | Create / Read / Official group reply | Full CRUD + Official reply |
| **`projects`, `projectMemberships`, `tasks`** | Featured only | Read; update assigned tasks | CRUD within assigned group(s) | Full CRUD |
| **`activities` & Contribution Verification** | — | Submit own; read own/team | Submit + Verify for assigned group | Full CRUD + Verify any |
| **Reports & Excel Exports** | — | Export own summary | Export assigned group reports | Export all platform reports |
| **`auditLogs`** | — | — | — | Read-only (Cloud Fn writes) |

---

## 14. Development Roadmap

Each phase is self-contained, testable, and builds strictly on verified earlier phases.

### Phase 1: Security Hardening, Tooling Cleanup & Core Foundation
- **Objectives:** Eliminate all critical vulnerabilities from the existing app, introduce Firebase Rules/Functions scaffolding, externalize config to `.env`, clean dead starter files, and generalize `AuthContext` + `ProtectedRoute` + `AppShell` foundations.
- **Dependencies:** None (starting point).

### Phase 2: Public Website, CMS & Registration Request Flow
- **Objectives:** Build the OBU Tech Builders public website (`/`, `/about`, `/events`, `/projects`), `contentPages` CMS reader/editor, and a secure Cloud Function-backed registration request flow (`/register`) with duplicate checks and Admin approval/rejection workflow (replacing direct unauthenticated writes to `students`).
- **Dependencies:** Phase 1 (Security Rules, Cloud Functions, Auth/Role infrastructure).

### Phase 3: Unified Auth, Role Dashboards & Student Management
- **Objectives:** Replace `/admin` with unified `/login` (supporting email or username via Cloud Function lookup, password reset, and suspended/pending state routing), build Admin, Group Leader, and Student dashboard shells, migrate/import legacy `students` safely, and add user activation/deactivation + immutable `auditLogs`.
- **Dependencies:** Phase 1 & Phase 2.

### Phase 4: Groups, Memberships & Group Isolation
- **Objectives:** Implement `groups` and `groupMemberships`, leader assignment, group workspace views, strict Firestore group-isolation rules, and Group Leader management scoped solely to assigned groups.
- **Dependencies:** Phase 3.

### Phase 5: Announcements, Notifications & Questions/Suggestions
- **Objectives:** Implement global and group-scoped `announcements`, real-time `notifications` bell + inbox (fanned out via Cloud Functions), and the `questions` & suggestions board with official replies.
- **Dependencies:** Phase 3 & Phase 4.

### Phase 6: Projects, Tasks, Events & Contribution Tracking
- **Objectives:** Implement `projects`, `projectMemberships`, `tasks` board, `events` with RSVPs, and `activities` verification + `contributionPoints` aggregation via Cloud Functions.
- **Dependencies:** Phase 4 & Phase 5.

### Phase 7: Group Chat & Private Messaging
- **Objectives:** Implement `conversations` and `messages` subcollections for 1:1 DMs and group chats, unread counters, message moderation for leaders/admins, and notification triggers.
- **Dependencies:** Phase 4 & Phase 5.

### Phase 8: Reports, Analytics & Production Launch Readiness
- **Objectives:** Build Admin and Group Leader analytics dashboards, expanded SheetJS Excel/CSV exporters, audit log filtering UI, composite index verification, performance tuning, and production security/load verification.
- **Dependencies:** Phases 1–7.

---

## 15. Phase 1 Implementation Plan (Detailed)

Phase 1 focuses **exclusively** on securing the existing application, removing dead code, and establishing the Firebase infrastructure required before adding any new platform features.

### Objectives
1. Remove hardcoded admin credentials, `ensureAdminExists()`, and `seedAdminAccount()` from client code.
2. Add version-controlled `firebase.json`, `.firebaserc`, `firestore.rules`, `firestore.indexes.json`, `storage.rules`, and `functions/` workspace.
3. Implement Firebase Auth Custom Claims (`role`, `status`) + secure CLI/Admin SDK bootstrap script for initial Admin provisioning (run offline by project owner, never in browser code).
4. Move Firebase config values to `.env` (`VITE_FIREBASE_*`) with `.env.example` committed (and `.env*` ignored in `.gitignore`).
5. Lock down existing `students` and `users` collections via `firestore.rules` so only verified Admins can read/update/delete `students`, and clients can never self-assign `role` or `status`.
6. Clean up dead template files, fix `BackgroundDecor` (`glow-tr`), fix `DashboardPage` light-mode styling + `onSnapshot` error handling + `Modal` `AnimatePresence` + `localStorage` `try/catch`, and extract shared constants (`src/config/constants.js`).

### Files Likely to Be Created
- `.env.example` (template of `VITE_FIREBASE_*` keys)
- `firebase.json`, `.firebaserc`, `firestore.rules`, `firestore.indexes.json`, `storage.rules`
- `functions/package.json`, `functions/src/index.ts` (initial bootstrap/claim sync & registration endpoint)
- `functions/scripts/seedAdmin.mjs` (local CLI-only Admin SDK script, never bundled in Vite)
- `src/config/constants.js` (shared `DEPARTMENTS`, `YEARS`, `ROLES`, `STATUSES`)
- `src/components/ui/Modal.jsx` (shared modal wrapper with proper `AnimatePresence` & `Escape` key support)

### Files Likely to Be Modified
- `.gitignore` (ensure `.env`, `.env.*`, `!.env.example`, and `functions/lib` are ignored)
- `index.html` (update title/description to OBU Tech Builders / current year)
- `src/index.css` (add missing `.glow-tr` animation or unify glow classes, add `prefers-reduced-motion` guard)
- `src/App.jsx` (safe `localStorage` parsing with `try/catch`, role-aware route scaffolding)
- `src/firebase/config.js` (read `import.meta.env.VITE_FIREBASE_*` with startup validation)
- `src/firebase/auth.js` (remove `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ensureAdminExists`, `seedAdminAccount`, and email-bypass logic; read `getIdTokenResult()` claims + `users/{uid}` status)
- `src/firebase/db.js` (add error callback to `subscribeToStudents`, normalize fields, prepare server-backed duplicate check)
- `src/contexts/AuthContext.jsx` (expose `role`, `status`, `profile`, `authError`)
- `src/components/ProtectedRoute.jsx` (support `allowedRoles` prop, check `status === 'active'`, support light/dark mode)
- `src/pages/AdminLoginPage.jsx` (remove auto-fix button and credential banner; remove unused imports)
- `src/pages/RegistrationPage.jsx` (consume `constants.js`, fix `group` class on button, fix `<select>` option styling in light mode)
- `src/pages/DashboardPage.jsx` (fix light-mode classes, add error state for `onSnapshot`, wrap modals in `<AnimatePresence>`, improve keyboard focus visibility on row action buttons)
- `src/components/dashboard/EditModal.jsx` & `DeleteModal.jsx` (use shared `Modal` + `constants.js`)
- `README.md` (document local setup, `.env`, Firebase Emulator Suite, and Admin bootstrap script)

### Files Likely to Be Removed (Cleanup)
- `src/App.css`, `src/assets/hero.png`, `src/assets/react.svg`, `src/assets/vite.svg`, `public/icons.svg`

### Database & Security Changes in Phase 1
- Deploy strict `firestore.rules` denying default read/write access and restricting `students` reads/writes to verified Admins (`request.auth.token.role == 'admin'`), while routing public registration submissions through a validated Cloud Function (or strict create-only rule with App Check / Cloud Function duplicate check) so `students` PII is never publicly readable.
- Protect `users/{uid}` so `role`, `status`, and `contributionPoints` are immutable from client writes.

### Phase 1 Testing Requirements
- **Firebase Emulator Suite Tests:**
  - Verify unauthenticated users cannot `list`, `get`, `update`, or `delete` `students` or `users`.
  - Verify authenticated `student` users cannot write `users/{uid}.role = 'admin'` or read other users' `students` PII.
  - Verify verified `admin` (via Custom Claim) can read, update, and delete `students`.
- **UI & Build Verification:**
  - `npm run lint` and `npm run build` pass with zero errors.
  - Light and dark mode render cleanly with accessible contrast on `/`, `/admin`, and `/dashboard`.
  - Removing `seedAdminAccount` leaves no hardcoded passwords or emails in `dist/` (verify via `grep` on build output).

---

## 16. Testing Strategy

1. **Static Analysis & Hygiene (Every Phase):**
   - Run `npm run lint` (`eslint .`) and `npm run build` (`vite build`) after every phase.
   - Scan `dist/` for unintended secret/credential strings.
2. **Firebase Emulator Suite (Security Rules & Cloud Functions):**
   - Use `@firebase/rules-unit-testing` with `vitest` to run automated allow/deny matrix tests against `firestore.rules` and `storage.rules` for every role (`guest`, `student`, `leader`, `admin`, `suspended` user, cross-group `leader`).
   - Test Cloud Functions locally (registration validation, duplicate prevention, approval workflow, role claim sync, audit log creation, activity point updates).
3. **Frontend Component & Integration Testing:**
   - Introduce `vitest` + `@testing-library/react` for critical forms (`RegistrationPage`, `LoginPage`, `EditModal`), route guards (`ProtectedRoute`), and pure utilities (`exportExcel.js`, `validators.js`, filter/sort helpers).
4. **End-to-End Role Workflows (Manual / Playwright on Emulators):**
   - Registration request → Admin approval → Student login → Group assignment → Leader isolation check → Announcement/Notification → Project task → Chat/DM → Deactivation block check → Excel export.

---

## 17. Final Recommendations

### Summary of Most Critical Security Problems
1. **Exposed Admin Credentials & Client-Side Admin Seeding (`src/firebase/auth.js`, `src/pages/AdminLoginPage.jsx`):** Hardcoded `ADMIN_EMAIL`/`ADMIN_PASSWORD` constants, a candidate-password reset routine (`ensureAdminExists`), and a public `"auto-fix account"` button that renders the credentials on-screen allow anyone to compromise admin access.
2. **Client-Side Privilege Escalation (`src/firebase/auth.js`):** `loginAdmin()` writes `role: 'admin'` to `users/{uid}` from the browser, and `onAuthChange()` grants admin status based solely on email matching rather than server-verified Custom Claims.
3. **Missing Server-Side Rules & Public PII Query (`src/firebase/db.js`, missing `firestore.rules`):** No `firestore.rules` exist in the repository, and the public registration page queries the `students` collection directly as an unauthenticated user—risking full exposure of registered student names, IDs, and emails.

### Recommended Exact Next Step
1. **Approve Phase 1** as outlined in Section 15 (do **not** build new community features yet).
2. Immediately **rotate the existing designated admin password** in the Firebase Console (Authentication → Users) and inspect existing Firestore rules in the Firebase Console to confirm `students` and `users` are not publicly readable/writable while Phase 1 is prepared.
3. Begin **Phase 1 execution**: initialize `firebase.json` + `firestore.rules` + `functions/`, move Firebase config to `.env`, remove `ensureAdminExists` / `seedAdminAccount` and all hardcoded credentials, and implement Custom-Claim-backed Admin authentication verified against the Firebase Emulator Suite.
