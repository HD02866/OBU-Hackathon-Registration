import { useEffect, useMemo, useState } from 'react'
import { FolderGit2, Search, Shield, Users } from 'lucide-react'
import AdminLayout from '../../components/layout/AdminLayout.jsx'
import PortalLayout from '../../components/layout/PortalLayout.jsx'
import { GROUP_TRACKS } from '../../config/constants.js'
import { useAuth } from '../../hooks/useAuth.js'
import { subscribeToPublishedGroups } from '../../services/groupService.js'

export default function CommunityGroupsPage({ darkMode, setDarkMode }) {
  const { isAdmin } = useAuth()
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [trackFilter, setTrackFilter] = useState('all')

  useEffect(() => {
    const unsub = subscribeToPublishedGroups(
      (list) => {
        setGroups(list)
        setLoading(false)
      },
      () => setLoading(false)
    )
    return () => unsub()
  }, [])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return groups.filter((g) => {
      if (trackFilter !== 'all' && g.track !== trackFilter) return false
      if (!q) return true
      const leaderMatch = g.leader?.fullName?.toLowerCase().includes(q)
      const memberMatch = (g.members || []).some(
        (m) =>
          m.fullName?.toLowerCase().includes(q) || m.username?.toLowerCase().includes(q)
      )
      return (
        g.name?.toLowerCase().includes(q) ||
        g.description?.toLowerCase().includes(q) ||
        leaderMatch ||
        memberMatch
      )
    })
  }, [groups, search, trackFilter])

  const content = (
    <div className="space-y-6">
      <div className="p-6 rounded-2xl bg-white/85 dark:bg-gray-900/65 border border-gray-200/80 dark:border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-black text-gray-900 dark:text-white">
            OBU Tech Builders Community Groups
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Published groups, Group Leader profiles, and assigned community members.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search groups, leaders, members…"
              className="pl-9 pr-3 py-2 rounded-xl border border-gray-300 dark:border-white/15 bg-white dark:bg-white/5 text-sm outline-none focus:ring-2 focus:ring-cyan-500/30"
            />
          </div>
          <select
            value={trackFilter}
            onChange={(e) => setTrackFilter(e.target.value)}
            aria-label="Filter groups by track"
            className="px-3 py-2 rounded-xl border border-gray-300 dark:border-white/15 bg-white dark:bg-white/5 text-sm outline-none"
          >
            <option value="all" className="bg-white dark:bg-gray-900">All Tracks</option>
            {GROUP_TRACKS.map((t) => (
              <option key={t} value={t} className="bg-white dark:bg-gray-900">
                {t}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="p-10 text-center text-sm text-gray-500 dark:text-gray-400">
          Loading published community groups…
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-10 text-center rounded-2xl bg-white/80 dark:bg-gray-900/60 border border-gray-200 dark:border-white/10 text-sm text-gray-500 dark:text-gray-400">
          {groups.length === 0
            ? 'No groups have been published yet.'
            : 'No published groups match your filter.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filtered.map((g) => (
            <article
              key={g.groupId}
              className="p-6 rounded-2xl bg-white/85 dark:bg-gray-900/65 border border-gray-200/80 dark:border-white/10 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white">
                    <FolderGit2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-gray-900 dark:text-white">{g.name}</h2>
                    <p className="text-xs font-semibold text-cyan-600 dark:text-cyan-400">
                      {g.track}
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 dark:bg-white/10">
                  {g.memberCount} / {g.capacity}
                </span>
              </div>

              <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                {g.description}
              </p>

              {/* Sanitized Leader Profile */}
              {g.leader ? (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 space-y-2">
                  <div className="flex items-center gap-3">
                    {g.leader.photoUrl ? (
                      <img
                        src={g.leader.photoUrl}
                        alt={g.leader.fullName}
                        className="w-10 h-10 rounded-xl object-cover"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-blue-600/15 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                        <Shield className="w-4 h-4" />
                      </div>
                    )}
                    <div>
                      <p className="text-sm font-bold text-gray-900 dark:text-white">
                        {g.leader.fullName}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        Group Leader · @{g.leader.username}
                      </p>
                    </div>
                  </div>
                  {g.leader.introduction && (
                    <p className="text-xs text-gray-600 dark:text-gray-300">
                      {g.leader.introduction}
                    </p>
                  )}
                  {g.leader.skills?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {g.leader.skills.map((skill) => (
                        <span
                          key={skill}
                          className="px-2 py-0.5 rounded-md bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 text-[11px] font-semibold"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs italic text-gray-400">Leader pending assignment</p>
              )}

              {/* Sanitized Assigned Members (never studentId or email) */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  <span>Assigned Members ({g.members?.length || 0})</span>
                </h3>
                {!g.members || g.members.length === 0 ? (
                  <p className="text-xs text-gray-400">No members assigned yet.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {g.members.map((m) => (
                      <div
                        key={m.uid}
                        className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-white/5 border border-gray-200/80 dark:border-white/10 text-xs"
                      >
                        <p className="font-semibold text-gray-900 dark:text-white">{m.fullName}</p>
                        <p className="text-gray-500 dark:text-gray-400">
                          @{m.username} · {m.department} ({m.academicYear})
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )

  if (isAdmin) {
    return (
      <AdminLayout
        darkMode={darkMode}
        setDarkMode={setDarkMode}
        title="Community Groups"
        subtitle="Published groups, leaders & sanitized member rosters"
      >
        {content}
      </AdminLayout>
    )
  }

  return (
    <PortalLayout darkMode={darkMode} setDarkMode={setDarkMode} title="Community Groups">
      {content}
    </PortalLayout>
  )
}
