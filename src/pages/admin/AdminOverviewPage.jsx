import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  Archive,
  ArrowRight,
  Clock,
  FolderGit2,
  ListChecks,
  Shield,
  Users,
} from 'lucide-react'
import AdminLayout from '../../components/layout/AdminLayout.jsx'
import StatsCard from '../../components/shared/StatsCard.jsx'
import { ACCOUNT_STATUS, ROLES, ROUTES } from '../../config/constants.js'
import { getLegacyStudentsCount, subscribeToAllUsers } from '../../services/userService.js'
import { subscribeToAdminGroups } from '../../services/groupService.js'
import { subscribeToAdminActivities } from '../../services/activityService.js'
import { mapAuthError } from '../../services/authService.js'

const STATUS_BADGE = {
  pending: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  active: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  suspended: 'bg-red-500/15 text-red-700 dark:text-red-300',
  inactive: 'bg-gray-500/15 text-gray-700 dark:text-gray-300',
  rejected: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
}

export default function AdminOverviewPage({ darkMode, setDarkMode }) {
  const [users, setUsers] = useState([])
  const [groups, setGroups] = useState([])
  const [activities, setActivities] = useState([])
  const [legacyCount, setLegacyCount] = useState('—')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const unsubUsers = subscribeToAllUsers(
      (list) => {
        setUsers(list)
        setLoading(false)
      },
      (err) => {
        setError(mapAuthError(err))
        setLoading(false)
      }
    )

    const unsubGroups = subscribeToAdminGroups(
      (list) => setGroups(list),
      (err) => setError(mapAuthError(err))
    )

    const unsubActivities = subscribeToAdminActivities(
      (list) => setActivities(list),
      () => {}
    )

    getLegacyStudentsCount()
      .then((count) => setLegacyCount(count))
      .catch(() => setLegacyCount('—'))

    return () => {
      unsubUsers()
      unsubGroups()
      unsubActivities()
    }
  }, [])

  const stats = useMemo(() => {
    const totalStudents = users.filter((u) => u.role === ROLES.STUDENT).length
    const pendingCount = users.filter((u) => u.accountStatus === ACCOUNT_STATUS.PENDING).length
    const activeLeaders = users.filter(
      (u) => u.role === ROLES.LEADER && u.accountStatus === ACCOUNT_STATUS.ACTIVE
    ).length
    const activeGroups = groups.filter((g) => g.status === 'active').length
    return { totalStudents, pendingCount, activeLeaders, activeGroups }
  }, [users, groups])

  const recentRegistrations = useMemo(() => users.slice(0, 6), [users])

  return (
    <AdminLayout
      darkMode={darkMode}
      setDarkMode={setDarkMode}
      title="Admin Overview"
      subtitle="OBU Tech Builders community operations & governance"
    >
      <div className="space-y-6">
        {error && (
          <div className="p-4 rounded-xl bg-red-50 dark:bg-red-900/25 border border-red-200 dark:border-red-500/30 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatsCard
            icon={Users}
            label="Total Students"
            value={loading ? '…' : stats.totalStudents}
            color="cyan"
            delay={0}
          />
          <StatsCard
            icon={Clock}
            label="Pending Registrations"
            value={loading ? '…' : stats.pendingCount}
            color="amber"
            delay={0.05}
          />
          <StatsCard
            icon={Shield}
            label="Active Group Leaders"
            value={loading ? '…' : stats.activeLeaders}
            color="blue"
            delay={0.1}
          />
          <StatsCard
            icon={FolderGit2}
            label="Active Groups"
            value={loading ? '…' : stats.activeGroups}
            color="emerald"
            delay={0.15}
          />
        </div>

        {/* Quick Actions */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link
            to={ROUTES.ADMIN_STUDENTS}
            className="p-5 rounded-2xl bg-white/85 dark:bg-gray-900/65 border border-gray-200/80 dark:border-white/10 hover:border-cyan-500/40 transition-all flex items-center justify-between gap-4"
          >
            <div>
              <p className="text-sm font-bold text-gray-900 dark:text-white">
                Review Pending &amp; Students
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                {stats.pendingCount} pending approval · {legacyCount} legacy hackathon records
              </p>
            </div>
            <ArrowRight className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
          </Link>

          <Link
            to={ROUTES.ADMIN_LEADERS}
            className="p-5 rounded-2xl bg-white/85 dark:bg-gray-900/65 border border-gray-200/80 dark:border-white/10 hover:border-cyan-500/40 transition-all flex items-center justify-between gap-4"
          >
            <div>
              <p className="text-sm font-bold text-gray-900 dark:text-white">
                Manage Group Leaders
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Assign leader roles, profiles &amp; capacities
              </p>
            </div>
            <ArrowRight className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
          </Link>

          <Link
            to={ROUTES.ADMIN_PREFERENCES}
            className="p-5 rounded-2xl bg-white/85 dark:bg-gray-900/65 border border-gray-200/80 dark:border-white/10 hover:border-cyan-500/40 transition-all flex items-center justify-between gap-4"
          >
            <div>
              <p className="text-sm font-bold text-gray-900 dark:text-white">
                Preferences &amp; Assignments
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 flex items-center gap-1">
                <ListChecks className="w-3.5 h-3.5" /> Publish leaders, review choices &amp; assign
              </p>
            </div>
            <ArrowRight className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
          </Link>
        </section>

        {/* Recent Registrations */}
        <section className="rounded-2xl bg-white/85 dark:bg-gray-900/65 border border-gray-200/80 dark:border-white/10 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 dark:border-white/10 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-gray-900 dark:text-white">
                Recent Registrations
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Latest community accounts created via secure registration
              </p>
            </div>
            <Link
              to={ROUTES.ADMIN_STUDENTS}
              className="text-xs font-semibold text-cyan-600 dark:text-cyan-400 hover:underline"
            >
              View all →
            </Link>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-gray-500 dark:text-gray-400">
              Loading registrations…
            </div>
          ) : recentRegistrations.length === 0 ? (
            <div className="p-8 text-center text-sm text-gray-500 dark:text-gray-400">
              No community accounts registered yet.
            </div>
          ) : (
            <div className="divide-y divide-gray-200 dark:divide-white/10">
              {recentRegistrations.map((u) => (
                <div
                  key={u.uid}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-gray-900 dark:text-white">
                        {u.fullName}
                      </span>
                      <span className="text-xs font-mono text-cyan-600 dark:text-cyan-400">
                        @{u.username}
                      </span>
                      <span className="text-xs font-mono text-gray-500 dark:text-gray-400">
                        {u.studentId}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                      {u.department} · {u.academicYear} · {u.email}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-bold uppercase bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-300">
                      {u.role}
                    </span>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold uppercase ${
                        STATUS_BADGE[u.accountStatus] || STATUS_BADGE.inactive
                      }`}
                    >
                      {u.accountStatus}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="p-5 rounded-2xl bg-white/85 dark:bg-gray-900/65 border border-gray-200/80 dark:border-white/10 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-500" />
              <span>Recent Community Activity</span>
            </h2>
            <Link
              to={ROUTES.ADMIN_NOTIFICATIONS}
              className="text-xs font-semibold text-cyan-600 dark:text-cyan-400 hover:underline"
            >
              View all →
            </Link>
          </div>
          {activities.length === 0 ? (
            <p className="text-xs text-gray-500 dark:text-gray-400">No recent community activity yet.</p>
          ) : (
            <ul className="space-y-1.5 text-xs text-gray-600 dark:text-gray-300">
              {activities.slice(0, 5).map((act) => (
                <li key={act.id}>
                  <strong className="text-gray-900 dark:text-white">{act.actorName}:</strong>{' '}
                  {act.summary}
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="p-4 rounded-2xl bg-slate-100/80 dark:bg-white/5 border border-gray-200 dark:border-white/10 flex items-center gap-3 text-xs text-gray-600 dark:text-gray-400">
          <Archive className="w-4 h-4 text-blue-500 shrink-0" />
          <span>
            Preserved legacy hackathon archive (`students` collection):{' '}
            <strong className="text-gray-900 dark:text-white">{legacyCount}</strong> read-only
            records safely retained.
          </span>
        </div>
      </div>
    </AdminLayout>
  )
}
