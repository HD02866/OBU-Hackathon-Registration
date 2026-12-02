import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Rocket,
  Save,
  SlidersHorizontal,
} from 'lucide-react'
import AdminLayout from '../../components/layout/AdminLayout.jsx'
import Modal from '../../components/ui/Modal.jsx'
import { ACCOUNT_STATUS, ROLES } from '../../config/constants.js'
import { subscribeToAllUsers } from '../../services/userService.js'
import { subscribeToAllLeaderProfiles } from '../../services/leaderService.js'
import {
  subscribeToAdminGroups,
  subscribeToAllActiveMemberships,
} from '../../services/groupService.js'
import {
  publishGroupAssignments,
  saveAssignmentDrafts,
  subscribeToAllPreferences,
  subscribeToAssignmentDrafts,
  subscribeToPreferenceConfig,
  updatePreferenceConfig,
} from '../../services/preferenceService.js'
import { mapAuthError } from '../../services/authService.js'

function toDatetimeLocal(ts) {
  if (!ts?.toDate) return ''
  const d = ts.toDate()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function PreferenceConfigForm({
  initialIsOpen,
  initialDeadlineLocal,
  initialPublishedIds,
  activeLeaders,
  leaderProfileMap,
  leaderCounts,
  busy,
  onSave,
}) {
  const [isOpen, setIsOpen] = useState(initialIsOpen)
  const [deadlineLocal, setDeadlineLocal] = useState(initialDeadlineLocal)
  const [publishedLeaderIds, setPublishedLeaderIds] = useState(initialPublishedIds)

  const handleToggleLeaderPublish = (uid) => {
    setPublishedLeaderIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    )
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const deadlineIso = deadlineLocal ? new Date(deadlineLocal).toISOString() : null
    onSave({ isOpen, deadlineIso, publishedLeaderIds })
  }

  const inputCls =
    'px-3 py-2 rounded-xl border border-gray-300 dark:border-white/15 bg-white dark:bg-white/5 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-cyan-500/30'

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
        <label className="flex items-center gap-2.5 p-3 rounded-xl border border-gray-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 cursor-pointer">
          <input
            type="checkbox"
            checked={isOpen}
            onChange={(e) => setIsOpen(e.target.checked)}
          />
          <div>
            <span className="text-sm font-bold block">Open Student Preference Window</span>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              Allows active students to submit/edit up to 3 ranked choices
            </span>
          </div>
        </label>

        <div>
          <label htmlFor="pref-deadline" className="block text-xs font-semibold mb-1">
            Submission Deadline
          </label>
          <input
            id="pref-deadline"
            type="datetime-local"
            value={deadlineLocal}
            onChange={(e) => setDeadlineLocal(e.target.value)}
            className={`${inputCls} w-full`}
          />
        </div>
      </div>

      <div>
        <p className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-2">
          Select Published Leaders (with configured leader profiles):
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {activeLeaders.map((l) => {
            const lp = leaderProfileMap.get(l.uid)
            const stats = leaderCounts.get(l.uid) || { first: 0, second: 0, third: 0, total: 0 }
            const checked = publishedLeaderIds.includes(l.uid)
            return (
              <label
                key={l.uid}
                className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 cursor-pointer ${
                  !lp
                    ? 'opacity-50 border-gray-200 dark:border-white/10'
                    : checked
                      ? 'border-cyan-500/50 bg-cyan-500/10'
                      : 'border-gray-200 dark:border-white/10 bg-white/50 dark:bg-white/5'
                }`}
              >
                <input
                  type="checkbox"
                  disabled={!lp}
                  checked={checked}
                  onChange={() => handleToggleLeaderPublish(l.uid)}
                  className="mt-0.5"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-gray-900 dark:text-white truncate">{l.fullName}</p>
                  {lp ? (
                    <p className="text-gray-500 dark:text-gray-400 mt-0.5">
                      Cap: {lp.capacity} · Picks: <strong>{stats.total}</strong> (1st:{' '}
                      {stats.first}, 2nd: {stats.second}, 3rd: {stats.third})
                    </p>
                  ) : (
                    <p className="text-amber-600 dark:text-amber-400 mt-0.5">
                      Configure leader profile first
                    </p>
                  )}
                </div>
              </label>
            )
          })}
        </div>
      </div>

      <button
        type="submit"
        disabled={busy}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-cyan-500 to-blue-600 cursor-pointer disabled:opacity-50"
      >
        <Save className="w-4 h-4" />
        <span>Save Preference Config</span>
      </button>
    </form>
  )
}

export default function AdminPreferencesPage({ darkMode, setDarkMode }) {
  const [users, setUsers] = useState([])
  const [leaderProfiles, setLeaderProfiles] = useState([])
  const [groups, setGroups] = useState([])
  const [memberships, setMemberships] = useState([])
  const [preferences, setPreferences] = useState([])
  const [savedDrafts, setSavedDrafts] = useState([])
  const [config, setConfig] = useState(null)

  const [draftEdits, setDraftEdits] = useState({})
  const [previewOpen, setPreviewOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const u1 = subscribeToAllUsers((l) => setUsers(l), (e) => setError(mapAuthError(e)))
    const u2 = subscribeToAllLeaderProfiles((l) => setLeaderProfiles(l), () => {})
    const u3 = subscribeToAdminGroups((l) => setGroups(l), () => {})
    const u4 = subscribeToAllActiveMemberships((l) => setMemberships(l), () => {})
    const u5 = subscribeToAllPreferences((l) => setPreferences(l), () => {})
    const u6 = subscribeToAssignmentDrafts((l) => setSavedDrafts(l), () => {})
    const u7 = subscribeToPreferenceConfig((c) => setConfig(c), () => {})

    return () => {
      u1()
      u2()
      u3()
      u4()
      u5()
      u6()
      u7()
    }
  }, [])

  const localDrafts = useMemo(() => {
    const map = {}
    for (const d of savedDrafts) {
      map[d.studentUid] = {
        groupId: d.groupId || '',
        isCapacityOverride: Boolean(d.isCapacityOverride),
      }
    }
    return { ...map, ...draftEdits }
  }, [savedDrafts, draftEdits])

  const activeStudents = useMemo(
    () =>
      users.filter(
        (u) => u.role === ROLES.STUDENT && u.accountStatus === ACCOUNT_STATUS.ACTIVE
      ),
    [users]
  )

  const activeLeaders = useMemo(
    () =>
      users.filter(
        (u) => u.role === ROLES.LEADER && u.accountStatus === ACCOUNT_STATUS.ACTIVE
      ),
    [users]
  )

  const leaderProfileMap = useMemo(
    () => new Map(leaderProfiles.map((lp) => [lp.uid, lp])),
    [leaderProfiles]
  )

  const userMap = useMemo(() => new Map(users.map((u) => [u.uid, u])), [users])
  const prefMap = useMemo(() => new Map(preferences.map((p) => [p.uid, p])), [preferences])
  const activeGroups = useMemo(() => groups.filter((g) => g.status === 'active'), [groups])
  const groupMap = useMemo(() => new Map(activeGroups.map((g) => [g.id, g])), [activeGroups])

  const currentGroupByStudent = useMemo(() => {
    const map = new Map()
    for (const m of memberships) {
      map.set(m.userId, m.groupId)
    }
    return map
  }, [memberships])

  const leaderCounts = useMemo(() => {
    const counts = new Map()
    for (const lp of leaderProfiles) {
      counts.set(lp.uid, { first: 0, second: 0, third: 0, total: 0 })
    }
    for (const p of preferences) {
      const ranked = Array.isArray(p.rankedLeaderIds) ? p.rankedLeaderIds : []
      ranked.forEach((lid, idx) => {
        if (!counts.has(lid)) counts.set(lid, { first: 0, second: 0, third: 0, total: 0 })
        const entry = counts.get(lid)
        if (idx === 0) entry.first += 1
        else if (idx === 1) entry.second += 1
        else if (idx === 2) entry.third += 1
        entry.total += 1
      })
    }
    return counts
  }, [leaderProfiles, preferences])

  const previewSummary = useMemo(() => {
    const byGroup = new Map()
    for (const g of activeGroups) {
      byGroup.set(g.id, { group: g, members: [], hasOverride: false })
    }

    for (const s of activeStudents) {
      const draft = localDrafts[s.uid]
      const effectiveGroupId = draft?.groupId || currentGroupByStudent.get(s.uid) || ''
      if (effectiveGroupId && byGroup.has(effectiveGroupId)) {
        const entry = byGroup.get(effectiveGroupId)
        const pref = prefMap.get(s.uid)
        const ranked = pref?.rankedLeaderIds || []
        const matchRank =
          entry.group.leaderUid && ranked.includes(entry.group.leaderUid)
            ? ranked.indexOf(entry.group.leaderUid) + 1
            : null
        entry.members.push({
          student: s,
          isDrafted: Boolean(draft?.groupId),
          isOverride: Boolean(draft?.isCapacityOverride),
          matchRank,
        })
        if (draft?.isCapacityOverride) entry.hasOverride = true
      }
    }

    return [...byGroup.values()]
  }, [activeGroups, activeStudents, localDrafts, currentGroupByStudent, prefMap])

  const handleSaveConfig = async (payload) => {
    setBusy(true)
    setError('')
    setFeedback('')
    try {
      await updatePreferenceConfig(payload)
      setFeedback('Preference configuration & published leaders saved.')
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  const handleDraftChange = (studentUid, patch) => {
    setDraftEdits((prev) => ({
      ...prev,
      [studentUid]: {
        groupId: prev[studentUid]?.groupId ?? localDrafts[studentUid]?.groupId ?? '',
        isCapacityOverride:
          prev[studentUid]?.isCapacityOverride ??
          localDrafts[studentUid]?.isCapacityOverride ??
          false,
        ...patch,
      },
    }))
  }

  const buildDraftPayload = () =>
    Object.entries(localDrafts)
      .filter(([, val]) => val.groupId !== undefined)
      .map(([studentUid, val]) => ({
        studentUid,
        groupId: val.groupId || null,
        isCapacityOverride: Boolean(val.isCapacityOverride),
      }))

  const handleSaveDrafts = async () => {
    setBusy(true)
    setError('')
    setFeedback('')
    try {
      await saveAssignmentDrafts(buildDraftPayload())
      setDraftEdits({})
      setFeedback('Draft assignments saved securely. Click Preview & Publish when ready.')
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  const handlePublishFinal = async () => {
    setBusy(true)
    setError('')
    setFeedback('')
    try {
      const payload = buildDraftPayload()
      if (payload.length > 0) {
        await saveAssignmentDrafts(payload)
      }
      const res = await publishGroupAssignments()
      setDraftEdits({})
      setPreviewOpen(false)
      setFeedback(
        `Published ${res.publishedGroups} groups (${res.assignedStudents} student assignments finalized).`
      )
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  const configKey = `${config?.updatedAt?.seconds ?? 'init'}:${config?.isOpen ?? false}:${(config?.publishedLeaderIds || []).join(',')}`

  const inputCls =
    'px-3 py-2 rounded-xl border border-gray-300 dark:border-white/15 bg-white dark:bg-white/5 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-cyan-500/30'

  return (
    <AdminLayout
      darkMode={darkMode}
      setDarkMode={setDarkMode}
      title="Leader Preferences & Assignment Builder"
      subtitle="Publish available leaders, review student preferences, preview & publish assignments"
    >
      <div className="space-y-6">
        {feedback && (
          <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-900/25 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-sm">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}
        {error && (
          <div className="flex items-center gap-2 p-3.5 rounded-xl bg-red-50 dark:bg-red-900/25 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <section className="p-6 rounded-2xl bg-white/85 dark:bg-gray-900/65 border border-gray-200/80 dark:border-white/10 space-y-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-cyan-500" />
            <h2 className="text-base font-bold text-gray-900 dark:text-white">
              Preference Window &amp; Published Leaders
            </h2>
          </div>

          <PreferenceConfigForm
            key={configKey}
            initialIsOpen={Boolean(config?.isOpen)}
            initialDeadlineLocal={toDatetimeLocal(config?.deadline)}
            initialPublishedIds={
              Array.isArray(config?.publishedLeaderIds) ? config.publishedLeaderIds : []
            }
            activeLeaders={activeLeaders}
            leaderProfileMap={leaderProfileMap}
            leaderCounts={leaderCounts}
            busy={busy}
            onSave={handleSaveConfig}
          />
        </section>

        <section className="rounded-2xl bg-white/85 dark:bg-gray-900/65 border border-gray-200/80 dark:border-white/10 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-gray-900 dark:text-white">
                Student Preferences &amp; Manual Group Assignment
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {preferences.length} of {activeStudents.length} active students submitted preferences.
                Assign all students (with or without preferences) and preview before publishing.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleSaveDrafts}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-gray-100 dark:bg-white/10 text-gray-800 dark:text-gray-100 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Drafts</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => setPreviewOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-cyan-500 to-blue-600 cursor-pointer disabled:opacity-50"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview &amp; Publish</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-100/80 dark:bg-white/5 border-b border-gray-200 dark:border-white/10 text-xs uppercase text-gray-500 dark:text-gray-400">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Ranked Leader Preferences</th>
                  <th className="px-4 py-3">Current Group</th>
                  <th className="px-4 py-3">Draft Assignment</th>
                  <th className="px-4 py-3">Override</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-white/10">
                {activeStudents.map((s) => {
                  const pref = prefMap.get(s.uid)
                  const ranked = pref?.rankedLeaderIds || []
                  const currentGid = currentGroupByStudent.get(s.uid) || ''
                  const draft = localDrafts[s.uid] || { groupId: '', isCapacityOverride: false }
                  const selectedGroup = groupMap.get(draft.groupId)
                  const matchIdx =
                    selectedGroup?.leaderUid && ranked.includes(selectedGroup.leaderUid)
                      ? ranked.indexOf(selectedGroup.leaderUid) + 1
                      : null

                  return (
                    <tr key={s.uid}>
                      <td className="px-4 py-3">
                        <p className="font-bold text-gray-900 dark:text-white">{s.fullName}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {s.department} · {s.academicYear}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {ranked.length === 0 ? (
                          <span className="italic text-gray-400">No preference submitted</span>
                        ) : (
                          <ol className="space-y-0.5">
                            {ranked.map((lid, idx) => (
                              <li key={lid}>
                                <span className="font-bold text-cyan-600 dark:text-cyan-400">
                                  #{idx + 1}
                                </span>{' '}
                                {userMap.get(lid)?.fullName || lid}
                              </li>
                            ))}
                          </ol>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-600 dark:text-gray-300">
                        {currentGid ? groupMap.get(currentGid)?.name || currentGid : 'Unassigned'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <select
                            aria-label={`Draft assignment for ${s.fullName}`}
                            value={draft.groupId}
                            onChange={(e) =>
                              handleDraftChange(s.uid, { groupId: e.target.value })
                            }
                            className={inputCls}
                          >
                            <option value="" className="bg-white dark:bg-gray-900">
                              Keep current / None
                            </option>
                            {activeGroups.map((g) => (
                              <option key={g.id} value={g.id} className="bg-white dark:bg-gray-900">
                                {g.name} (Cap {g.capacity})
                              </option>
                            ))}
                          </select>
                          {matchIdx && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shrink-0">
                              Choice #{matchIdx}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.isCapacityOverride}
                            onChange={(e) =>
                              handleDraftChange(s.uid, { isCapacityOverride: e.target.checked })
                            }
                          />
                          <span>Override cap</span>
                        </label>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <Modal
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title="Preview Final Group Assignments"
        subtitle="Verify group capacities and preference alignment before publishing to Community Groups"
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4">
          <div className="max-h-96 overflow-y-auto space-y-3">
            {previewSummary.map(({ group, members, hasOverride }) => {
              const overCap = members.length > group.capacity
              const leaderName = group.leaderUid
                ? userMap.get(group.leaderUid)?.fullName || 'Unknown'
                : 'Unassigned'
              return (
                <div
                  key={group.id}
                  className="p-4 rounded-xl border border-gray-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-sm text-gray-900 dark:text-white">
                        {group.name}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        Leader: {leaderName} · {group.track}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                        overCap && !hasOverride
                          ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                          : overCap && hasOverride
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {members.length} / {group.capacity}
                      {overCap ? (hasOverride ? ' (Override)' : ' (Over Capacity!)') : ''}
                    </span>
                  </div>

                  {members.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {members.map(({ student, matchRank, isDrafted }) => (
                        <span
                          key={student.uid}
                          className={`px-2 py-0.5 rounded-md text-xs ${
                            isDrafted
                              ? 'bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 font-semibold'
                              : 'bg-gray-200/70 dark:bg-white/10 text-gray-700 dark:text-gray-300'
                          }`}
                        >
                          {student.fullName}
                          {matchRank ? ` (#${matchRank})` : ''}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs italic text-gray-400">No students assigned</p>
                  )}
                </div>
              )
            })}
          </div>

          <div className="flex gap-3 pt-2 border-t border-gray-200 dark:border-white/10">
            <button
              type="button"
              onClick={() => setPreviewOpen(false)}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-gray-100 dark:bg-white/10 cursor-pointer"
            >
              Back to Editing
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handlePublishFinal}
              className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 cursor-pointer disabled:opacity-50"
            >
              <Rocket className="w-4 h-4" />
              <span>{busy ? 'Publishing…' : 'Publish Final Assignments'}</span>
            </button>
          </div>
        </div>
      </Modal>
    </AdminLayout>
  )
}
