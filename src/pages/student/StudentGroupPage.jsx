import { useEffect, useMemo, useState } from 'react'
import {
  Activity,
  AlertCircle,
  FolderGit2,
  Megaphone,
  MessageSquare,
  RefreshCw,
  Shield,
  Users,
} from 'lucide-react'
import PortalLayout from '../../components/layout/PortalLayout.jsx'
import MessagingWorkspace from '../../components/shared/MessagingWorkspace.jsx'
import ProjectsWorkspace from '../../components/shared/ProjectsWorkspace.jsx'
import UpdatesFeed from '../../components/shared/UpdatesFeed.jsx'
import { useAuth } from '../../hooks/useAuth.js'
import { subscribeToPublishedGroups } from '../../services/groupService.js'
import { subscribeToGroupAnnouncements } from '../../services/announcementService.js'
import { subscribeToGroupActivities } from '../../services/activityService.js'
import { createOrGetConversation } from '../../services/messagingService.js'
import { mapAuthError } from '../../services/authService.js'

export default function StudentGroupPage({ darkMode, setDarkMode }) {
  const { profile } = useAuth()
  const [publishedGroups, setPublishedGroups] = useState([])
  const [groupAnnouncements, setGroupAnnouncements] = useState([])
  const [groupActivities, setGroupActivities] = useState([])
  const [groupConvId, setGroupConvId] = useState(null)
  const [loadingGroup, setLoadingGroup] = useState(true)
  const [loadingDetails, setLoadingDetails] = useState(false)
  const [error, setError] = useState('')
  const [retryTick, setRetryTick] = useState(0)

  useEffect(() => {
    return subscribeToPublishedGroups(
      (list) => {
        setPublishedGroups(list)
        setLoadingGroup(false)
      },
      (err) => {
        setError(mapAuthError(err))
        setLoadingGroup(false)
      }
    )
  }, [retryTick])

  const profileGroupIds = profile?.groupIds
  const myGroup = useMemo(() => {
    const ids = Array.isArray(profileGroupIds) ? profileGroupIds : []
    return publishedGroups.find((g) => ids.includes(g.groupId)) || null
  }, [publishedGroups, profileGroupIds])

  const activeGroupId = myGroup?.groupId || null

  useEffect(() => {
    if (!activeGroupId) return undefined
    let active = true
    const u1 = subscribeToGroupAnnouncements(
      [activeGroupId],
      (l) => {
        setGroupAnnouncements(l)
        setLoadingDetails(false)
      },
      (err) => {
        setError(mapAuthError(err))
        setLoadingDetails(false)
      }
    )
    const u2 = subscribeToGroupActivities(
      activeGroupId,
      (l) => setGroupActivities(l),
      (err) => setError(mapAuthError(err))
    )
    createOrGetConversation({ type: 'group', groupId: activeGroupId })
      .then((res) => {
        if (active) setGroupConvId(res.conversationId)
      })
      .catch((err) => {
        if (active) setError(mapAuthError(err))
      })
    return () => {
      active = false
      u1()
      u2()
    }
  }, [activeGroupId, retryTick])

  const handleRetry = () => {
    setError('')
    setLoadingGroup(true)
    if (activeGroupId) setLoadingDetails(true)
    setRetryTick((t) => t + 1)
  }

  return (
    <PortalLayout darkMode={darkMode} setDarkMode={setDarkMode} title="My Group">
      {error && (
        <div className="mb-4 flex items-center justify-between gap-3 p-3.5 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-500/30 text-xs text-red-700 dark:text-red-300">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </span>
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold bg-red-500/15 hover:bg-red-500/25 cursor-pointer shrink-0"
          >
            <RefreshCw className="w-3 h-3" /> Retry
          </button>
        </div>
      )}

      {loadingGroup ? (
        <div className="p-8 text-center rounded-2xl bg-white/85 dark:bg-[#111827] border border-gray-200 dark:border-white/10 text-xs text-gray-500 dark:text-[#94A3B8]">
          Loading your group workspace…
        </div>
      ) : !myGroup ? (
        <div className="p-8 rounded-2xl bg-white/85 dark:bg-[#111827] border border-gray-200 dark:border-white/10 text-center space-y-2">
          <Users className="w-8 h-8 text-[#00D4FF] mx-auto" />
          <h2 className="text-base font-bold text-gray-900 dark:text-[#F8FAFC]">
            No Published Group Assigned Yet
          </h2>
          <p className="text-xs text-gray-500 dark:text-[#94A3B8]">
            Once an administrator finalizes and publishes group assignments, your group workspace will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Group Overview & Leader */}
          <section className="p-6 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-200 dark:border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-gradient-to-br from-[#00D4FF] to-[#6366F1] text-[#080D18]">
                  <FolderGit2 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-gray-900 dark:text-[#F8FAFC]">
                    {myGroup.name}
                  </h2>
                  <p className="text-xs font-semibold text-cyan-600 dark:text-[#00D4FF]">
                    {myGroup.track}
                  </p>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-100 dark:bg-[#172033]">
                {myGroup.memberCount} / {myGroup.capacity} Members
              </span>
            </div>

            <p className="text-xs text-gray-600 dark:text-[#94A3B8] leading-relaxed">
              {myGroup.description}
            </p>

            {myGroup.leader && (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#172033] border border-gray-200/80 dark:border-white/10 space-y-2">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[#00D4FF]" />
                  <p className="text-xs font-bold text-gray-900 dark:text-[#F8FAFC]">
                    Group Leader: {myGroup.leader.fullName} (@{myGroup.leader.username})
                  </p>
                </div>
                {myGroup.leader.introduction && (
                  <p className="text-xs text-gray-600 dark:text-[#94A3B8]">
                    {myGroup.leader.introduction}
                  </p>
                )}
              </div>
            )}

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-[#94A3B8] mb-2">
                Group Members ({myGroup.members?.length || 0})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {(myGroup.members || []).map((m) => (
                  <div
                    key={m.uid}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-[#172033] border border-gray-200/80 dark:border-white/10 text-xs"
                  >
                    <p className="font-bold text-gray-900 dark:text-[#F8FAFC]">{m.fullName}</p>
                    <p className="text-[11px] text-gray-500 dark:text-[#94A3B8]">
                      @{m.username} · {m.department} ({m.academicYear})
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Group Announcements */}
          <section className="space-y-3">
            <h3 className="text-sm font-bold text-gray-900 dark:text-[#F8FAFC] flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#00D4FF]" />
              <span>Group Announcements</span>
            </h3>
            {loadingDetails ? (
              <div className="p-6 text-center rounded-2xl bg-white/85 dark:bg-[#111827] border border-gray-200 dark:border-white/10 text-xs text-gray-500 dark:text-[#94A3B8]">
                Loading group announcements…
              </div>
            ) : (
              <UpdatesFeed announcements={groupAnnouncements} emptyText="No group announcements yet." />
            )}
          </section>

          {/* Active Group Projects */}
          <section className="space-y-3">
            <h3 className="text-sm font-bold text-gray-900 dark:text-[#F8FAFC]">
              Active Group Projects
            </h3>
            <ProjectsWorkspace activeGroupId={activeGroupId} />
          </section>

          {/* Group Chat */}
          <section className="space-y-3">
            <h3 className="text-sm font-bold text-gray-900 dark:text-[#F8FAFC] flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#00D4FF]" />
              <span>Group Messages</span>
            </h3>
            <MessagingWorkspace initialConversationId={groupConvId} />
          </section>

          {/* Recent Group Activity */}
          <section className="p-5 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 space-y-3">
            <h3 className="text-sm font-bold text-gray-900 dark:text-[#F8FAFC] flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#22C55E]" />
              <span>Recent Group Activities</span>
            </h3>
            {groupActivities.length === 0 ? (
              <p className="text-xs text-gray-500 dark:text-[#94A3B8]">No recent group activities.</p>
            ) : (
              <ul className="space-y-2">
                {groupActivities.slice(0, 8).map((act) => (
                  <li key={act.id} className="text-xs text-gray-600 dark:text-[#94A3B8]">
                    <strong className="text-gray-900 dark:text-[#F8FAFC]">{act.actorName}:</strong>{' '}
                    {act.summary}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </PortalLayout>
  )
}
