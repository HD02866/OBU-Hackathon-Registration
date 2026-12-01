# OBU Tech Builders — Legacy Data Preservation & Migration Plan

## 1. Preserved Legacy Data (`students` Collection)

Prior to Phase 1, the application stored hackathon registrations in the Cloud Firestore collection **`students`**.

### Legacy Schema (`students/{docId}`)
| Field | Type | Notes |
| :--- | :--- | :--- |
| `name` | `string` | Student's full name |
| `studentId` | `string` | Institutional ID (unnormalized) |
| `department` | `string` | One of the 4 OBU departments |
| `year` | `string` | `1st Year` – `5th Year` |
| `email` | `string` | Student email (unnormalized) |
| `registeredAt` | `Timestamp` | Server timestamp |
| `updatedAt` | `Timestamp` | Optional; set on edit |

### Phase 1 Preservation Guarantees
- The `students` collection is **never deleted, renamed, or overwritten** in Phase 1.
- `firestore.rules` sets `allow read: if isAdmin();` and `allow write: if false;` on `/students/{studentDocId}`, eliminating public PII exposure while keeping legacy records intact for Admins.
- Phase 1 registration creates new community accounts in `users/{uid}` (with lookup indexes `usernames/{usernameLower}` and `studentIds/{studentIdKey}`) without modifying legacy `students` documents.

---

## 2. Pre-Migration Backup Procedure

Before performing any future migration (Phase 3+):
1. Export Firestore using the Google Cloud CLI into a dedicated Cloud Storage bucket:
   ```bash
   gcloud firestore export gs://<YOUR_BACKUP_BUCKET>/backups/pre-migration-$(date +%Y%m%d) \
     --project=obu-hackathon-competition \
     --collection-ids=students,users
   ```
2. Verify the export operation completes successfully before running any migration script.

---

## 3. Compatibility & Future Migration Strategy (Phase 3+)

Because legacy `students` records have **no Firebase Auth `uid`, `username`, or password**, they cannot be directly logged into without account onboarding:

1. **Option 1 — Self-Service Onboarding (Recommended):** Legacy hackathon participants register via `/register` with a chosen `username` and `password`. Their legacy `students` record remains intact as historical hackathon data (`students` archive).
2. **Option 2 — Admin-Assisted Invitation:** A Phase 3 Admin script/Cloud Function imports selected `students` records into `users/{uid}` with `accountStatus: 'active'` (or `'pending'`), creates their Firebase Auth account, and sends a password-setup link via email.
3. Legacy `students` documents should be retained read-only (or tagged `migratedToUid`) rather than deleted.

---

## 4. Rollback Plan

If Phase 1 changes need to be reverted locally:
1. Checkout the pre-Phase-1 Git baseline commit (`main` branch created prior to Phase 1 changes):
   ```bash
   git checkout main
   ```
2. Do **not** deploy `firestore.rules`, `storage.rules`, or `functions` until tested in the Firebase Emulator Suite and approved.
