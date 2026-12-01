# OBU Tech Builders

**Mission:** *Learn. Build. Share. Innovate. Grow.*

Community Collaboration & Student Management Platform for the Computer Science student community at **Oda Bultum University (OBU)**.

---

## Phase 1 Foundation Scope

This repository is undergoing a phased upgrade from the legacy *OBU Hackathon Registration* app into **OBU Tech Builders**. Phase 1 establishes the secure foundation:

- **Application Identity:** Updated branding, metadata, and technology-community UI.
- **Secure Authentication:** Firebase Authentication (email/password, password reset, session persistence, and strict Custom Claim + Firestore profile verification).
- **Role-Based Access Control:** `admin`, `leader` (Group Leader), and `student` roles enforced by Firestore Security Rules and Cloud Functions.
- **Account Status Lifecycle:** `pending`, `active`, `suspended`, `inactive`, and `rejected` enforcement across frontend route guards and backend rules.
- **Trusted Registration & Approval:** Student registration requests create `pending` accounts via a Cloud Function (`registerStudentAccount`) with server-side uniqueness checks (zero public PII exposure). Admins approve or reject via `reviewRegistration`.
- **Legacy Data Preservation:** Existing records in the `students` collection remain untouched and read-only for Admins.

---

## Local Development Setup

### 1. Environment Variables
Copy `.env.example` to `.env.local` and fill in your Firebase project values:

```bash
cp .env.example .env.local
```

Set `VITE_USE_EMULATORS=true` in `.env.local` when developing or testing against the local Firebase Emulator Suite.

### 2. Install Dependencies

```bash
npm install
cd functions && npm install && cd ..
```

### 3. Run Frontend Dev Server

```bash
npm run dev
```

### 4. Run Lint, Unit Tests, and Build

```bash
npm run lint
npm test
npm run build
```

### 5. Run Firebase Emulator Suite, Security Rules & Cloud Functions Tests

```bash
firebase emulators:exec --only auth,firestore,storage "npm run test:rules && npm run test:functions"
```

---

## Admin Provisioning & Data Migration

- Initial Admin setup, role promotion, and account recovery procedures are documented in [docs/ADMIN_PROVISIONING.md](docs/ADMIN_PROVISIONING.md).
- Legacy `students` preservation, backup, and rollback instructions are documented in [docs/DATA_PRESERVATION.md](docs/DATA_PRESERVATION.md).
