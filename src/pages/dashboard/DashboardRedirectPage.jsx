import { Navigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth.js'
import { getRoleHomeRoute, ROUTES } from '../../config/constants.js'

export default function DashboardRedirectPage() {
  const { role } = useAuth()
  return <Navigate to={getRoleHomeRoute(role) || ROUTES.ACCOUNT_STATUS} replace />
}
