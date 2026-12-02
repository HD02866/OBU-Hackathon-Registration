import { useEffect, useState } from 'react'
import { FolderGit2, Shield, Users } from 'lucide-react'
import PortalLayout from '../../components/layout/PortalLayout.jsx'
import { useAuth } from '../../hooks/useAuth.js'
import { subscribeToOwnLeaderProfile } from '../../services/leaderService.js'
import {
  subscribeToGroupMemberships,
  subscribeToLeaderGroups,
} from '../../services/groupService.js'

export default function LeaderFoundationPage({ darkMode, setDarkMode }) {
  const { profile, role, accountStatus, currentUser } = useAuth()
  const [leaderProfile, setLeaderProfile] = useState(null)
  const [groups, setGroups] = useState([])
  const [members, setMembers] = useState([])

  useEffect(() => {
    if (!currentUser?.uid) return undefined
    const u1 = subscribeToOwnLeaderProfile(currentUser.uid, (lp) => setLeaderProfile(lp), () => {})
    const u2 = subscribeToLeaderGroups(currentUser.uid, (g) => setGroups(g), () => {})
    return () => {
      u1()
      u2()
    }
  }, [currentUser?.uid])

  const activeGroup = groups.find((g) => g.status === 'active') || groups[0] || null

  useEffect(() => {
    if (!activeGroup?.id) return undefined
    return subscribeToGroupMemberships(activeGroup.id, (m) => setMembers(m), () => {})
  }, [activeGroup?.id])

  return (
    <PortalLayout darkMode={darkMode} setDarkMode={setDarkMode} title="Group Leader Portal">
      <div className="space-y-6">
        <div className="p-7 rounded-2xl bg-white/85 dark:bg-gray-900/65 border border-gray-200/80 dark:border-white/10 space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 text-blue-700 dark:text-blue-300 text-xs font-bold uppercase tracking-wider">
            <Shield className="w-3.5 h-3.5" />
            <span>Group Leader Workspace</span>
          </div>
          <h1 className="text-2xl font-black text-gray-900 dark:text-white">
            Welcome, {profile?.fullName}
          </h1>
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Verified Role: <strong>{role}</strong> · Account Status: <strong>{accountStatus}</strong>
          </p>
          {leaderProfile && (
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {leaderProfile.introduction}
            </p>
          )}
        </div>

        {activeGroup ? (
          <section className="p-6 rounded-2xl bg-white/85 dark:bg-gray-900/65 border border-gray-200/80 dark:border-white/10 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-200 dark:border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-400">
                  <FolderGit2 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">
                    {activeGroup.name}
                  </h2>
                  <p className="text-xs text-cyan-600 dark:text-cyan-400 font-semibold">
                    {activeGroup.track} · {activeGroup.status}
                  </p>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-100 dark:bg-white/10">
                {members.length} / {activeGroup.capacity} Members
              </span>
            </div>

            <p className="text-sm text-gray-600 dark:text-gray-300">{activeGroup.description}</p>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-3 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                <span>Assigned Group Members</span>
              </h3>
              {members.length === 0 ? (
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  No students assigned to your group yet.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {members.map((m) => (
                    <div
                      key={m.id}
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-gray-200 dark:border-white/10"
                    >
                      <p className="text-sm font-bold text-gray-900 dark:text-white">
                        {m.memberName}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        @{m.memberUsername} · {m.memberDepartment} ({m.memberAcademicYear})
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        ) : (
          <div className="p-6 rounded-2xl bg-white/85 dark:bg-gray-900/65 border border-gray-200/80 dark:border-white/10 text-sm text-gray-600 dark:text-gray-400">
            No group is currently assigned to you. An administrator will assign your group soon.
          </div>
        )}
      </div>
    </PortalLayout>
  )
}
