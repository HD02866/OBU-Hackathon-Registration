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
import {
  handleCreateOrGetConversation,
  handleGetCommunityDirectory,
  handleLeaderUpdateGroupInfo,
  handleManageAnnouncement,
  handleManageProject,
  handleManageQuestion,
  handleMarkConversationRead,
  handleMarkNotificationsRead,
  handleReplyQuestion,
  handleSendChatMessage,
  handleSendNotificationBroadcast,
  handleSubmitQuestion,
  handleUpdateOwnStudentProfile,
} from './phase3Handlers.js'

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

// ─── Phase 3 Callables ───────────────────────────────────────────────────────
export const updateOwnStudentProfile = onCall((request) =>
  handleUpdateOwnStudentProfile(request, { auth, db })
)

export const leaderUpdateGroupInfo = onCall((request) =>
  handleLeaderUpdateGroupInfo(request, { auth, db })
)

export const manageAnnouncement = onCall((request) =>
  handleManageAnnouncement(request, { auth, db })
)

export const getCommunityDirectory = onCall((request) =>
  handleGetCommunityDirectory(request, { auth, db })
)

export const createOrGetConversation = onCall((request) =>
  handleCreateOrGetConversation(request, { auth, db })
)

export const sendChatMessage = onCall((request) =>
  handleSendChatMessage(request, { auth, db })
)

export const markConversationRead = onCall((request) =>
  handleMarkConversationRead(request, { auth, db })
)

export const submitQuestion = onCall((request) =>
  handleSubmitQuestion(request, { auth, db })
)

export const replyQuestion = onCall((request) =>
  handleReplyQuestion(request, { auth, db })
)

export const manageQuestion = onCall((request) =>
  handleManageQuestion(request, { auth, db })
)

export const sendNotificationBroadcast = onCall((request) =>
  handleSendNotificationBroadcast(request, { auth, db })
)

export const markNotificationsRead = onCall((request) =>
  handleMarkNotificationsRead(request, { auth, db })
)

export const manageProject = onCall((request) =>
  handleManageProject(request, { auth, db })
)
