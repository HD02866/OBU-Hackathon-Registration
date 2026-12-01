import { onCall } from 'firebase-functions/v2/https'
import { getAdminServices } from './firebaseAdmin.js'
import {
  handleRegisterStudent,
  handleReviewRegistration,
  handleUpdateUserRoleAndStatus,
} from './handlers.js'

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
