import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FolderGit2, HelpCircle, Megaphone, MessageSquare, Pencil, Save, Shield, Users } from 'lucide-react'
import PortalLayout from '../../components/layout/PortalLayout.jsx'
import { GROUP_TRACKS, ROUTES } from '../../config/constants.js'
import { useAuth } from '../../hooks/useAuth.js'
import { subscribeToOwnLeaderProfile } from '../../services/leaderService.js'
import {
  leaderUpdateGroupInfo,
  subscribeToGroupMemberships,
  subscribeToLeaderGroups,
} from '../../services/groupService.js'
import { mapAuthError } from '../../services/authService.js'

function GroupEditBox({ group }) {
  const [description, setDescription] = useState(group.description || '')
  const [track, setTrack] = useState(group.track || GROUP_TRACKS[0])
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    setMsg('')
    setErr('')
    try {
      await leaderUpdateGroupInfo({ groupId: group.id, description, track })
      setMsg('Group description & track updated.')
    } catch (error) {
      setErr(mapAuthError(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSave} className="p-4 rounded-xl bg-slate-50 dark:bg-[#172033] border border-gray-200 dark:border-white/10 space-y-3">
      <p className="text-xs font-bold text-gray-900 dark:text-[#F8FAFC] flex items-center gap-1.5">
        <Pencil className="w-3.5 h-3.5 text-[#00D4FF]" />
        <span>Edit Permitted Group Information</span>
      </p>
      {msg && <p className="text-xs text-[#22C55E]">{msg}</p>}
      {err && <p className="text-xs text-red-400">{err}</p>}
      <select
        value={track}
        onChange={(e) => setTrack(e.target.value)}
        className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-white/10 bg-white dark:bg-[#111827] text-xs"
      >
        {GROUP_TRACKS.map((t) => (
          <option key={t} value={t} className="bg-white dark:bg-[#111827]">
            {t}
          </option>
        ))}
      </select>
      <textarea
        rows={3}
        minLength={10}
        maxLength={600}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-white/10 bg-white dark:bg-[#111827] text-xs"
      />
      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#00D4FF] text-[#080D18] cursor-pointer disabled:opacity-50"
      >
        <Save className="w-3.5 h-3.5" />
        <span>{saving ? 'Saving…' : 'Update Group Info'}</span>
      </button>
    </form>
  )
}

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
    <PortalLayout darkMode={darkMode} setDarkMode={setDarkMode} title="Group Leader Workspace">
      <div className="space-y-6">
        <div className="p-7 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00D4FF]/15 text-cyan-700 dark:text-[#00D4FF] text-xs font-bold uppercase tracking-wider">
            <Shield className="w-3.5 h-3.5" />
            <span>Group Leader Workspace</span>
          </div>
          <h2 className="text-2xl font-black text-gray-900 dark:text-[#F8FAFC]">
            Welcome, {profile?.fullName}
          </h2>
          <p className="text-xs text-gray-600 dark:text-[#94A3B8]">
            Verified Role: <strong>{role}</strong> · Account Status: <strong>{accountStatus}</strong>
          </p>
          {leaderProfile && (
            <p className="text-xs text-gray-500 dark:text-[#94A3B8]">
              {leaderProfile.introduction}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Link
            to={ROUTES.LEADER_UPDATES}
            className="p-4 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 hover:border-[#00D4FF]/40"
          >
            <Megaphone className="w-4 h-4 text-[#00D4FF] mb-1.5" />
            <p className="text-xs font-bold">Group Announcements</p>
            <p className="text-[11px] text-gray-500 dark:text-[#94A3B8]">Post updates to your group</p>
          </Link>
          <Link
            to={ROUTES.LEADER_MESSAGES}
            className="p-4 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 hover:border-[#00D4FF]/40"
          >
            <MessageSquare className="w-4 h-4 text-[#22C55E] mb-1.5" />
            <p className="text-xs font-bold">Messages &amp; Group Chat</p>
            <p className="text-[11px] text-gray-500 dark:text-[#94A3B8]">Coordinate with members &amp; Admins</p>
          </Link>
          <Link
            to={ROUTES.LEADER_QUESTIONS}
            className="p-4 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 hover:border-[#00D4FF]/40"
          >
            <HelpCircle className="w-4 h-4 text-[#6366F1] mb-1.5" />
            <p className="text-xs font-bold">Assigned Questions</p>
            <p className="text-[11px] text-gray-500 dark:text-[#94A3B8]">Answer assigned student requests</p>
          </Link>
        </div>

        {activeGroup ? (
          <section className="p-6 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-200 dark:border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-[#00D4FF]/15 text-[#00D4FF]">
                  <FolderGit2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-gray-900 dark:text-[#F8FAFC]">
                    {activeGroup.name}
                  </h3>
                  <p className="text-xs text-[#00D4FF] font-semibold">
                    {activeGroup.track} · {activeGroup.status}
                  </p>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-100 dark:bg-[#172033]">
                {members.length} / {activeGroup.capacity} Members
              </span>
            </div>

            {activeGroup.status === 'active' && (
              <GroupEditBox
                key={`${activeGroup.id}:${activeGroup.updatedAt?.seconds ?? ''}`}
                group={activeGroup}
              />
            )}

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-[#94A3B8] mb-3 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                <span>Assigned Group Members</span>
              </h4>
              {members.length === 0 ? (
                <p className="text-xs text-gray-500 dark:text-[#94A3B8]">
                  No students assigned to your group yet.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {members.map((m) => (
                    <div
                      key={m.id}
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#172033] border border-gray-200 dark:border-white/10"
                    >
                      <p className="text-sm font-bold text-gray-900 dark:text-[#F8FAFC]">
                        {m.memberName}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-[#94A3B8]">
                        @{m.memberUsername} · {m.memberDepartment} ({m.memberAcademicYear})
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        ) : (
          <div className="p-6 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 text-sm text-gray-600 dark:text-[#94A3B8]">
            No group is currently assigned to you. An administrator will assign your group soon.
          </div>
        )}
      </div>
    </PortalLayout>
  )
}
