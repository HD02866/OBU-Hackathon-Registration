import { onCall } from 'firebase-functions/v2/https'
import { getAdminServices } from './firebaseAdmin.js'
import {
  handleRegisterStudent,
  handleReviewRegistration,
  handleUpdateUserRoleAndStatus,
} from './handlers.js'
import {
  handleAdminUpdateStudentProfile,
  handleManageGroup,
  handleManageGroupMembership,
  handlePublishGroupAssignments,
  handleSaveAssignmentDrafts,
  handleSubmitLeaderPreferences,
  handleUpdatePreferenceConfig,
  handleUpsertLeaderProfile,
} from './phase2Handlers.js'

const { auth, db } = getAdminServices()

export const registerStudentAccount = onCall((request) =>
  handleRegisterStudent(request.data, { auth, db })
)

export const reviewRegistration = onCall((request) =>
  handleReviewRegistration(request, { auth, db })
)

export const updateUserRoleAndStatus = onCall((request) =>
  handleUpdateUserRoleAndStatus(request, { auth, db })
)

// ─── Phase 2 Callables ───────────────────────────────────────────────────────
export const adminUpdateStudentProfile = onCall((request) =>
  handleAdminUpdateStudentProfile(request, { auth, db })
)

export const upsertLeaderProfile = onCall((request) =>
  handleUpsertLeaderProfile(request, { auth, db })
)

export const manageGroup = onCall((request) =>
  handleManageGroup(request, { auth, db })
)

export const manageGroupMembership = onCall((request) =>
  handleManageGroupMembership(request, { auth, db })
)

export const updatePreferenceConfig = onCall((request) =>
  handleUpdatePreferenceConfig(request, { auth, db })
)

export const submitLeaderPreferences = onCall((request) =>
  handleSubmitLeaderPreferences(request, { auth, db })
)

export const saveAssignmentDrafts = onCall((request) =>
  handleSaveAssignmentDrafts(request, { auth, db })
)

export const publishGroupAssignments = onCall((request) =>
  handlePublishGroupAssignments(request, { auth, db })
)
