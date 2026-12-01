# OBU Tech Builders — Admin Provisioning & Recovery Guide

This document defines the **only authorized procedure** for creating, promoting, or recovering `admin` accounts in **OBU Tech Builders**.

> **Security Policy:**
> - Admin credentials must **never** be hardcoded in frontend or backend source files.
> - Admin accounts must **never** be self-assigned or auto-created from browser code.
> - All Admin role grants require trusted **Firebase Admin SDK** access and synchronize both **Firebase Auth Custom Claims** (`role: 'admin'`, `accountStatus: 'active'`) and the Firestore `users/{uid}` profile.

---

## 1. Prerequisites

1. **Firebase Project Access:** Owner or Editor IAM permission on the Firebase project (`obu-hackathon-competition`).
2. **Service Account Key (for production CLI usage):**
   - Generate a service account JSON key from **Firebase Console → Project Settings → Service Accounts → Generate new private key**.
   - Store the JSON file **outside** the repository (never commit it).
   - Export its path in your trusted shell session:
     ```bash
     export GOOGLE_APPLICATION_CREDENTIALS="/path/to/serviceAccountKey.json"
     ```
     *(On Windows PowerShell: `$env:GOOGLE_APPLICATION_CREDENTIALS="C:\secure\serviceAccountKey.json"`)*
3. **Install Cloud Functions dependencies:**
   ```bash
   cd functions
   npm install
   ```

---

## 2. Provisioning the Initial Admin

### Option A: Promote an Existing Verified Account (Recommended)
1. Have the administrator register or be created in Firebase Auth (via Firebase Console → Authentication → Add user, with a strong unique password).
2. Run the trusted provisioning script from `functions/` with `--promote-existing` (explicit opt-in required so existing accounts are never silently elevated):
   ```bash
   node scripts/provisionAdmin.mjs --email "<admin-email>" --name "<Full Name>" --project "obu-hackathon-competition" --promote-existing
   ```
3. The script:
   - Locates the user by email in Firebase Auth.
   - Atomically checks/reserves `usernames/{usernameLower}` and `studentIds/{staffIdKey}` if creating a new profile, or promotes the existing profile.
   - Sets Custom Claims `{ role: 'admin', accountStatus: 'active' }`, updates `users/{uid}`, revokes refresh tokens on promotion, and writes `ADMIN_PROVISIONED` to `auditLogs`.
4. The administrator signs out and signs back in on `/login` (or refreshes their ID token) so the client receives the updated Custom Claims.

### Option B: Provision a New Admin via Password-Setup Link
If the email does not yet exist in Firebase Auth, run without `--promote-existing`:
```bash
node scripts/provisionAdmin.mjs --email "<admin-email>" --name "<Full Name>" --username "<admin_username>" --project "obu-hackathon-competition"
```
This creates the account with a high-entropy random secret in memory (never stored or logged) and prints a **one-time Firebase password reset link** for the administrator to set their own private password.

---

## 3. Promoting, Suspending & Token Revocation Behavior

Once an initial `admin` exists and Cloud Functions are deployed:
- Use `updateUserRoleAndStatus` (or `provisionAdmin.mjs --promote-existing` for emergency CLI promotion).
- Every role or status change updates Firebase Auth Custom Claims, Firestore `users/{uid}`, and `auditLogs` transactionally.
- **Token Lifecycle & Revocation:**
  - **ID Token Expiration:** Firebase ID tokens are stateless JWTs valid for up to 1 hour.
  - **Refresh-Token Revocation:** When restricting access (`suspended`, `inactive`, `rejected`) or changing roles, `updateUserRoleAndStatus` calls `auth.revokeRefreshTokens(targetUid)` so no new ID tokens can be minted without re-authentication.
  - **Immediate vs. Eventual Enforcement:** `firestore.rules` verifies live `users/{uid}.accountStatus == 'active'` on every request (blocking restricted users immediately), and Cloud Functions check `tokensValidAfterTime` against `auth_time`. Because `storage.rules` cannot query Firestore, an already-minted Storage ID token can remain accepted until natural JWT expiry (up to 1 hour) unless Auth is also disabled in the Console.

---

## 4. Safe Account Recovery Procedure

If an administrator is locked out or forgets their password:
1. **Standard Password Reset:** Use `/forgot-password` on the web app, which triggers Firebase Authentication's `sendPasswordResetEmail()` flow.
2. **Console / IAM Recovery (if email access changed):**
   - A project owner logs into the **Firebase Console → Authentication → Users**, verifies identity out-of-band, updates the email or sends a password reset link, and ensures the user is enabled.
3. **Compromised Admin Account:**
   - Immediately disable the account in **Firebase Console → Authentication → Users** (or run `updateUserRoleAndStatus` from another admin account to set `accountStatus: 'suspended'`).
   - Revoke refresh tokens using Firebase Admin SDK (`getAuth().revokeRefreshTokens(uid)`).
   - Audit `auditLogs` for unauthorized actions.

---

## 5. Local Emulator Admin Provisioning

When running local tests with the Firebase Emulator Suite:
```bash
export FIRESTORE_EMULATOR_HOST="127.0.0.1:8080"
export FIREBASE_AUTH_EMULATOR_HOST="127.0.0.1:9099"
node functions/scripts/provisionAdmin.mjs --email "emulator-admin@obu.local" --name "Emulator Admin" --project "obu-hackathon-competition"
```
Then set the test password via the Auth Emulator UI or `sendPasswordResetEmail` in the emulator.
