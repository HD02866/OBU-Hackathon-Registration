import { Shield, Users } from 'lucide-react'
import PortalLayout from '../../components/layout/PortalLayout.jsx'
import { useAuth } from '../../hooks/useAuth.js'

export default function LeaderFoundationPage({ darkMode, setDarkMode }) {
  const { profile, role, accountStatus } = useAuth()

  return (
    <PortalLayout darkMode={darkMode} setDarkMode={setDarkMode} title="Group Leader Portal (Phase 1)">
      <div className="space-y-6">
        <div className="p-7 rounded-2xl bg-white/85 dark:bg-gray-900/65 border border-gray-200/80 dark:border-white/10 space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 text-blue-700 dark:text-blue-300 text-xs font-bold uppercase tracking-wider">
            <Shield className="w-3.5 h-3.5" />
            <span>Group Leader Foundation</span>
          </div>
          <h1 className="text-2xl font-black text-gray-900 dark:text-white">
            Welcome, {profile?.fullName}
          </h1>
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Verified Role: <strong>{role}</strong> · Account Status: <strong>{accountStatus}</strong>
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-white/85 dark:bg-gray-900/65 border border-gray-200/80 dark:border-white/10 flex items-start gap-4">
          <div className="p-3 rounded-xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-400">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-gray-900 dark:text-white">
              Assigned Group Management (Coming in Phase 4)
            </h2>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
              Your Group Leader dashboard will manage assigned technical groups, group chat,
              group announcements, projects, tasks, and student contribution verifications with
              strict group isolation.
            </p>
          </div>
        </div>
      </div>
    </PortalLayout>
  )
}
