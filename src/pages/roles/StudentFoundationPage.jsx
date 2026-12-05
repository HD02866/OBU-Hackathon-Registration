import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  AlertCircle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Bell,
  CheckCircle2,
  Clock,
  FolderKanban,
  HelpCircle,
  Megaphone,
  MessageSquare,
  Shield,
  Star,
  UserCheck,
  Users,
  X,
} from 'lucide-react'
import PortalLayout from '../../components/layout/PortalLayout.jsx'
import { ROUTES } from '../../config/constants.js'
import { useAuth } from '../../hooks/useAuth.js'
import { subscribeToAvailableLeaderProfiles } from '../../services/leaderService.js'
import {
  subscribeToOwnPreference,
  subscribeToPreferenceConfig,
  submitLeaderPreferences,
} from '../../services/preferenceService.js'
import { subscribeToPublishedGroups } from '../../services/groupService.js'
import {
  subscribeToCommunityAnnouncements,
  subscribeToGroupAnnouncements,
} from '../../services/announcementService.js'
import { subscribeToOwnNotifications } from '../../services/notificationService.js'
import { subscribeToMemberProjects } from '../../services/projectService.js'
import { subscribeToCommunityActivities } from '../../services/activityService.js'
import { mapAuthError } from '../../services/authService.js'

function PreferenceEditor({
  availableLeaders,
  leaderMap,
  canEdit,
  initialRanked,
  initialNotes,
}) {
  const [rankedIds, setRankedIds] = useState(initialRanked)
  const [notes, setNotes] = useState(initialNotes)
  const [saving, setSaving] = useState(false)
  const [savedMsg, setSavedMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  const addChoice = (uid) => {
    if (!canEdit || rankedIds.includes(uid) || rankedIds.length >= 3) return
    setRankedIds((prev) => [...prev, uid])
  }

  const removeChoice = (uid) => {
    if (!canEdit) return
    setRankedIds((prev) => prev.filter((id) => id !== uid))
  }

  const moveChoice = (index, dir) => {
    if (!canEdit) return
    const nextIdx = index + dir
    if (nextIdx < 0 || nextIdx >= rankedIds.length) return
    const copy = [...rankedIds]
    ;[copy[index], copy[nextIdx]] = [copy[nextIdx], copy[index]]
    setRankedIds(copy)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setSavedMsg('')
    setErrorMsg('')
    try {
      await submitLeaderPreferences({ rankedLeaderIds: rankedIds, notes })
      setSavedMsg('Your ranked leader preferences were saved privately.')
    } catch (err) {
      setErrorMsg(mapAuthError(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      {savedMsg && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Selected Ranked List */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
            Your Ranked Choices ({rankedIds.length} / 3)
          </p>

          {rankedIds.length === 0 ? (
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Select up to 3 Group Leaders from the cards below in order of preference.
            </p>
          ) : (
            <div className="space-y-2">
              {rankedIds.map((lid, idx) => {
                const l = leaderMap.get(lid)
                return (
                  <div
                    key={lid}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-white/10"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-6 h-6 rounded-full bg-cyan-500 text-white text-xs font-black flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-gray-900 dark:text-white truncate">
                          {l?.fullName || lid}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                          @{l?.username || 'leader'} · Capacity {l?.capacity ?? '—'}
                        </p>
                      </div>
                    </div>

                    {canEdit && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveChoice(idx, -1)}
                          disabled={idx === 0}
                          className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                          title="Move up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveChoice(idx, 1)}
                          disabled={idx === rankedIds.length - 1}
                          className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                          title="Move down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeChoice(lid)}
                          className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 cursor-pointer"
                          title="Remove"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          <div>
            <label htmlFor="pref-notes" className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Optional Motivation / Notes (visible only to Admins)
            </label>
            <textarea
              id="pref-notes"
              rows={2}
              maxLength={300}
              disabled={!canEdit}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Share what you hope to learn or build…"
              className="w-full px-3.5 py-2 rounded-xl border border-gray-300 dark:border-white/15 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-cyan-500/30 disabled:opacity-60"
            />
          </div>

          {canEdit && (
            <button
              type="submit"
              disabled={saving || rankedIds.length === 0}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-cyan-500 to-blue-600 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving Preferences…' : 'Save Ranked Preferences'}</span>
            </button>
          )}
        </div>
      </form>

      {/* Available Leaders Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {availableLeaders.map((lp) => {
          const rankIdx = rankedIds.indexOf(lp.uid)
          const selected = rankIdx >= 0
          return (
            <div
              key={lp.uid}
              className={`p-5 rounded-2xl border transition-all space-y-3 ${
                selected
                  ? 'border-cyan-500/50 bg-cyan-500/5'
                  : 'border-gray-200/80 dark:border-white/10 bg-white/70 dark:bg-white/5'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  {lp.photoUrl ? (
                    <img
                      src={lp.photoUrl}
                      alt={lp.fullName}
                      className="w-11 h-11 rounded-xl object-cover border border-gray-200 dark:border-white/15"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white">
                      <Shield className="w-5 h-5" />
                    </div>
                  )}
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                      {lp.fullName}
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      @{lp.username} · Capacity {lp.capacity}
                    </p>
                  </div>
                </div>

                {selected ? (
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-cyan-500 text-white">
                    Choice #{rankIdx + 1}
                  </span>
                ) : (
                  canEdit && (
                    <button
                      type="button"
                      disabled={rankedIds.length >= 3}
                      onClick={() => addChoice(lp.uid)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-cyan-700 dark:text-cyan-300 bg-cyan-500/15 hover:bg-cyan-500/25 cursor-pointer disabled:opacity-40"
                    >
                      <Star className="w-3.5 h-3.5" />
                      <span>Select</span>
                    </button>
                  )
                )}
              </div>

              <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                {lp.introduction}
              </p>

              {lp.groupDescription && (
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  <strong>Group Focus:</strong> {lp.groupDescription}
                </p>
              )}

              {lp.skills?.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {lp.skills.map((skill) => (
                    <span
                      key={skill}
                      className="px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-700 dark:text-blue-300 text-[11px] font-semibold"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default function StudentFoundationPage({ darkMode, setDarkMode }) {
  const { profile, role, accountStatus, currentUser } = useAuth()
  const [availableLeaders, setAvailableLeaders] = useState([])
  const [prefConfig, setPrefConfig] = useState(null)
  const [ownPref, setOwnPref] = useState(null)
  const [publishedGroups, setPublishedGroups] = useState([])
  const [communityUpdates, setCommunityUpdates] = useState([])
  const [groupUpdates, setGroupUpdates] = useState([])
  const [notifications, setNotifications] = useState([])
  const [projects, setProjects] = useState([])
  const [activities, setActivities] = useState([])
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30000)
    return () => clearInterval(id)
  }, [])

  const profileGroupIds = profile?.groupIds
  useEffect(() => {
    if (!currentUser?.uid) return undefined
    const u1 = subscribeToAvailableLeaderProfiles((l) => setAvailableLeaders(l), () => {})
    const u2 = subscribeToPreferenceConfig((c) => setPrefConfig(c), () => {})
    const u3 = subscribeToOwnPreference(currentUser.uid, (p) => setOwnPref(p), () => {})
    const u4 = subscribeToPublishedGroups((g) => setPublishedGroups(g), () => {})
    const u5 = subscribeToCommunityAnnouncements((a) => setCommunityUpdates(a), () => {})
    const u6 = subscribeToGroupAnnouncements(profileGroupIds, (a) => setGroupUpdates(a), () => {})
    const u7 = subscribeToOwnNotifications(currentUser.uid, (n) => setNotifications(n), () => {})
    const u8 = subscribeToMemberProjects(currentUser.uid, (p) => setProjects(p), () => {})
    const u9 = subscribeToCommunityActivities((a) => setActivities(a), () => {})
    return () => {
      u1()
      u2()
      u3()
      u4()
      u5()
      u6()
      u7()
      u8()
      u9()
    }
  }, [currentUser?.uid, profileGroupIds])

  const leaderMap = useMemo(
    () => new Map(availableLeaders.map((lp) => [lp.uid, lp])),
    [availableLeaders]
  )

  const myAssignedGroups = useMemo(() => {
    const groupIds = Array.isArray(profileGroupIds) ? profileGroupIds : []
    return publishedGroups.filter((g) => groupIds.includes(g.groupId))
  }, [publishedGroups, profileGroupIds])

  const latestAnnouncements = useMemo(() => {
    const map = new Map()
    for (const a of [...communityUpdates, ...groupUpdates]) map.set(a.id, a)
    return [...map.values()]
      .sort((a, b) => (b.publishedAt?.seconds ?? 0) - (a.publishedAt?.seconds ?? 0))
      .slice(0, 3)
  }, [communityUpdates, groupUpdates])

  const deadlineDate = prefConfig?.deadline?.toDate ? prefConfig.deadline.toDate() : null
  const isPastDeadline = Boolean(deadlineDate && nowMs > deadlineDate.getTime())
  const isAssignmentsPublished = Boolean(prefConfig?.assignmentsPublished)
  const canEditPrefs = Boolean(prefConfig?.isOpen && !isPastDeadline && !isAssignmentsPublished)

  const prefKey = `${ownPref?.updatedAt?.seconds ?? 'new'}:${(ownPref?.rankedLeaderIds || []).join(',')}`

  return (
    <PortalLayout darkMode={darkMode} setDarkMode={setDarkMode} title="Student Dashboard">
      <div className="space-y-6">
        {/* Welcome & Profile Summary */}
        <div className="p-6 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {profile?.profilePhotoUrl ? (
              <img
                src={profile.profilePhotoUrl}
                alt={profile.fullName}
                className="w-14 h-14 rounded-2xl object-cover border border-white/15 shrink-0"
              />
            ) : (
              <div className="w-14 h-14 rounded-2xl bg-[#00D4FF]/15 text-[#00D4FF] flex items-center justify-center shrink-0">
                <UserCheck className="w-6 h-6" />
              </div>
            )}
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#00D4FF]/15 text-cyan-700 dark:text-[#00D4FF] text-[10px] font-bold uppercase tracking-wider">
                {role} · {accountStatus}
              </div>
              <h2 className="text-xl font-black text-gray-900 dark:text-[#F8FAFC]">
                Welcome back, {profile?.fullName}
              </h2>
              <p className="text-xs text-gray-600 dark:text-[#94A3B8]">
                @{profile?.username} · {profile?.studentId} · {profile?.department} ({profile?.academicYear})
              </p>
            </div>
          </div>

          <Link
            to={ROUTES.STUDENT_PROFILE}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-[#172033] text-gray-800 dark:text-[#F8FAFC] border border-gray-200 dark:border-white/10 hover:border-[#00D4FF]/40 self-start md:self-auto"
          >
            <span>Edit Profile</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#00D4FF]" />
          </Link>
        </div>

        {/* Quick Access */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Link
            to={ROUTES.STUDENT_GROUP}
            className="p-4 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 hover:border-[#00D4FF]/40 transition-colors"
          >
            <Users className="w-4 h-4 text-[#00D4FF] mb-2" />
            <p className="text-xs font-bold text-gray-900 dark:text-[#F8FAFC]">My Group</p>
            <p className="text-[11px] text-gray-500 dark:text-[#94A3B8]">Team &amp; group chat</p>
          </Link>
          <Link
            to={ROUTES.STUDENT_MESSAGES}
            className="p-4 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 hover:border-[#00D4FF]/40 transition-colors"
          >
            <MessageSquare className="w-4 h-4 text-[#22C55E] mb-2" />
            <p className="text-xs font-bold text-gray-900 dark:text-[#F8FAFC]">Messages</p>
            <p className="text-[11px] text-gray-500 dark:text-[#94A3B8]">Private &amp; group chats</p>
          </Link>
          <Link
            to={ROUTES.STUDENT_QUESTIONS}
            className="p-4 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 hover:border-[#00D4FF]/40 transition-colors"
          >
            <HelpCircle className="w-4 h-4 text-[#6366F1] mb-2" />
            <p className="text-xs font-bold text-gray-900 dark:text-[#F8FAFC]">Ask Question</p>
            <p className="text-[11px] text-gray-500 dark:text-[#94A3B8]">Support &amp; feedback</p>
          </Link>
          <Link
            to={ROUTES.STUDENT_PROJECTS}
            className="p-4 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 hover:border-[#00D4FF]/40 transition-colors"
          >
            <FolderKanban className="w-4 h-4 text-amber-400 mb-2" />
            <p className="text-xs font-bold text-gray-900 dark:text-[#F8FAFC]">Projects</p>
            <p className="text-[11px] text-gray-500 dark:text-[#94A3B8]">{projects.length} active</p>
          </Link>
        </section>

        {/* Assigned Group & Leader + Active Projects */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="p-5 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900 dark:text-[#F8FAFC] flex items-center gap-2">
                <Users className="w-4 h-4 text-[#00D4FF]" />
                <span>Assigned Group &amp; Leader</span>
              </h3>
              <Link to={ROUTES.STUDENT_GROUP} className="text-xs font-semibold text-cyan-600 dark:text-[#00D4FF]">
                Open My Group
              </Link>
            </div>
            {myAssignedGroups.length === 0 ? (
              <p className="text-xs text-gray-500 dark:text-[#94A3B8]">
                Not assigned to a published group yet. Submit your leader preferences below when open.
              </p>
            ) : (
              myAssignedGroups.map((g) => (
                <div key={g.groupId} className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#172033] space-y-1 text-xs">
                  <p className="font-bold text-gray-900 dark:text-[#F8FAFC]">
                    {g.name} <span className="text-[#00D4FF]">({g.track})</span>
                  </p>
                  <p className="text-gray-600 dark:text-[#94A3B8]">
                    Leader: <strong>{g.leader?.fullName || 'TBA'}</strong> · Members: {g.memberCount} / {g.capacity}
                  </p>
                </div>
              ))
            )}
          </section>

          <section className="p-5 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900 dark:text-[#F8FAFC] flex items-center gap-2">
                <FolderKanban className="w-4 h-4 text-[#6366F1]" />
                <span>Active Projects &amp; Participation</span>
              </h3>
              <Link to={ROUTES.STUDENT_PROJECTS} className="text-xs font-semibold text-cyan-600 dark:text-[#00D4FF]">
                Manage
              </Link>
            </div>
            {projects.length === 0 ? (
              <p className="text-xs text-gray-500 dark:text-[#94A3B8]">
                No active projects yet. Start or join a project from the Projects tab.
              </p>
            ) : (
              <div className="space-y-2">
                {projects.slice(0, 3).map((p) => (
                  <div key={p.id} className="p-3 rounded-xl bg-slate-50 dark:bg-[#172033] text-xs">
                    <p className="font-bold text-gray-900 dark:text-[#F8FAFC]">{p.title}</p>
                    <p className="text-[11px] text-gray-500 dark:text-[#94A3B8]">
                      {p.track} · {(p.tasks || []).length} task(s)
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Latest Announcements, Recent Notifications & Community Activity */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <section className="p-5 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900 dark:text-[#F8FAFC] flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-[#00D4FF]" />
                <span>Latest Updates</span>
              </h3>
              <Link to={ROUTES.STUDENT_UPDATES} className="text-xs font-semibold text-cyan-600 dark:text-[#00D4FF]">
                View all
              </Link>
            </div>
            {latestAnnouncements.length === 0 ? (
              <p className="text-xs text-gray-500 dark:text-[#94A3B8]">No announcements yet.</p>
            ) : (
              <div className="space-y-2">
                {latestAnnouncements.map((a) => (
                  <div key={a.id} className="p-3 rounded-xl bg-slate-50 dark:bg-[#172033] text-xs">
                    <p className="font-bold text-gray-900 dark:text-[#F8FAFC] truncate">{a.title}</p>
                    <p className="text-[11px] text-gray-500 dark:text-[#94A3B8] truncate">{a.category}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="p-5 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 space-y-3">
            <h3 className="text-sm font-bold text-gray-900 dark:text-[#F8FAFC] flex items-center gap-2">
              <Bell className="w-4 h-4 text-amber-400" />
              <span>Recent Notifications</span>
            </h3>
            {notifications.length === 0 ? (
              <p className="text-xs text-gray-500 dark:text-[#94A3B8]">You are all caught up.</p>
            ) : (
              <div className="space-y-2">
                {notifications.slice(0, 4).map((n) => (
                  <div key={n.id} className="p-3 rounded-xl bg-slate-50 dark:bg-[#172033] text-xs">
                    <p className="font-bold text-gray-900 dark:text-[#F8FAFC] truncate">{n.title}</p>
                    <p className="text-[11px] text-gray-500 dark:text-[#94A3B8] truncate">{n.body}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="p-5 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 space-y-3">
            <h3 className="text-sm font-bold text-gray-900 dark:text-[#F8FAFC] flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#22C55E]" />
              <span>Community Activity</span>
            </h3>
            {activities.length === 0 ? (
              <p className="text-xs text-gray-500 dark:text-[#94A3B8]">No recent community activity.</p>
            ) : (
              <ul className="space-y-2">
                {activities.slice(0, 4).map((act) => (
                  <li key={act.id} className="text-xs text-gray-600 dark:text-[#94A3B8]">
                    <strong className="text-gray-900 dark:text-[#F8FAFC]">{act.actorName}:</strong>{' '}
                    {act.summary}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Leader Preference System (Preserved from Phase 2) */}
        <section className="p-6 rounded-2xl bg-white/85 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-gray-900 dark:text-[#F8FAFC]">
                Group Leader Preference Selection
              </h2>
              <p className="text-xs text-gray-500 dark:text-[#94A3B8]">
                Choose up to 3 ranked Group Leaders. Your preferences remain private to Admins.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-slate-100 dark:bg-[#172033] text-gray-700 dark:text-gray-200">
              <Clock className="w-3.5 h-3.5 text-[#00D4FF]" />
              <span>
                {isAssignmentsPublished
                  ? 'Locked (Assignments Published)'
                  : !prefConfig?.isOpen
                    ? 'Window Closed'
                    : isPastDeadline
                      ? 'Deadline Passed'
                      : deadlineDate
                        ? `Open until ${deadlineDate.toLocaleString()}`
                        : 'Open'}
              </span>
            </div>
          </div>

          {availableLeaders.length === 0 ? (
            <p className="text-xs text-gray-500 dark:text-[#94A3B8] py-4">
              No Group Leaders have been published for preference selection yet.
            </p>
          ) : (
            <PreferenceEditor
              key={prefKey}
              availableLeaders={availableLeaders}
              leaderMap={leaderMap}
              canEdit={canEditPrefs}
              initialRanked={ownPref?.rankedLeaderIds || []}
              initialNotes={ownPref?.notes || ''}
            />
          )}
        </section>
      </div>
    </PortalLayout>
  )
}
