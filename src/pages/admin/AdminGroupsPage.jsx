import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  ArrowRightLeft,
  CheckCircle2,
  FolderPlus,
  Pencil,
  Power,
  RotateCcw,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react'
import AdminLayout from '../../components/layout/AdminLayout.jsx'
import Modal from '../../components/ui/Modal.jsx'
import { ACCOUNT_STATUS, GROUP_TRACKS, ROLES } from '../../config/constants.js'
import { subscribeToAllUsers } from '../../services/userService.js'
import {
  manageGroup,
  manageGroupMembership,
  subscribeToAdminGroups,
  subscribeToAllActiveMemberships,
} from '../../services/groupService.js'
import { mapAuthError } from '../../services/authService.js'

const EMPTY_GROUP_FORM = {
  name: '',
  description: '',
  track: GROUP_TRACKS[0],
  capacity: 10,
  leaderUid: '',
}

export default function AdminGroupsPage({ darkMode, setDarkMode }) {
  const [groups, setGroups] = useState([])
  const [users, setUsers] = useState([])
  const [memberships, setMemberships] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  const [groupModalOpen, setGroupModalOpen] = useState(false)
  const [editingGroup, setEditingGroup] = useState(null)
  const [groupForm, setGroupForm] = useState(EMPTY_GROUP_FORM)

  const [rosterGroup, setRosterGroup] = useState(null)
  const [assignStudentUid, setAssignStudentUid] = useState('')
  const [assignOverride, setAssignOverride] = useState(false)

  const [transferTarget, setTransferTarget] = useState(null) // membership doc
  const [transferGroupId, setTransferGroupId] = useState('')
  const [transferOverride, setTransferOverride] = useState(false)

  useEffect(() => {
    const unsubG = subscribeToAdminGroups(
      (list) => {
        setGroups(list)
        setLoading(false)
      },
      (err) => {
        setError(mapAuthError(err))
        setLoading(false)
      }
    )
    const unsubU = subscribeToAllUsers((list) => setUsers(list), () => {})
    const unsubM = subscribeToAllActiveMemberships((list) => setMemberships(list), () => {})

    return () => {
      unsubG()
      unsubU()
      unsubM()
    }
  }, [])

  const userMap = useMemo(() => new Map(users.map((u) => [u.uid, u])), [users])

  const activeLeaders = useMemo(
    () =>
      users.filter(
        (u) => u.role === ROLES.LEADER && u.accountStatus === ACCOUNT_STATUS.ACTIVE
      ),
    [users]
  )

  const activeStudents = useMemo(
    () =>
      users.filter(
        (u) => u.role === ROLES.STUDENT && u.accountStatus === ACCOUNT_STATUS.ACTIVE
      ),
    [users]
  )

  const membershipsByGroup = useMemo(() => {
    const map = new Map()
    for (const m of memberships) {
      if (!map.has(m.groupId)) map.set(m.groupId, [])
      map.get(m.groupId).push(m)
    }
    return map
  }, [memberships])

  const openCreateModal = () => {
    setEditingGroup(null)
    setGroupForm(EMPTY_GROUP_FORM)
    setGroupModalOpen(true)
  }

  const openEditModal = (g) => {
    setEditingGroup(g)
    setGroupForm({
      name: g.name || '',
      description: g.description || '',
      track: g.track || GROUP_TRACKS[0],
      capacity: g.capacity ?? 10,
      leaderUid: g.leaderUid || '',
    })
    setGroupModalOpen(true)
  }

  const handleGroupSubmit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    setFeedback('')
    try {
      await manageGroup({
        action: editingGroup ? 'update' : 'create',
        groupId: editingGroup?.id,
        ...groupForm,
        capacity: Number(groupForm.capacity),
        leaderUid: groupForm.leaderUid || null,
      })
      setFeedback(editingGroup ? `Updated group "${groupForm.name}".` : `Created group "${groupForm.name}".`)
      setGroupModalOpen(false)
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  const handleToggleGroupStatus = async (g) => {
    setBusy(true)
    setError('')
    setFeedback('')
    const action = g.status === 'active' ? 'deactivate' : 'reactivate'
    try {
      await manageGroup({ action, groupId: g.id })
      setFeedback(`${action === 'deactivate' ? 'Deactivated' : 'Reactivated'} group "${g.name}".`)
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  const handleAssignStudent = async (e) => {
    e.preventDefault()
    if (!rosterGroup || !assignStudentUid) return
    setBusy(true)
    setError('')
    setFeedback('')
    try {
      await manageGroupMembership({
        action: 'assign',
        studentUid: assignStudentUid,
        targetGroupId: rosterGroup.id,
        allowCapacityOverride: assignOverride,
      })
      setFeedback('Student assigned to group.')
      setAssignStudentUid('')
      setAssignOverride(false)
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  const handleRemoveMember = async (membership) => {
    setBusy(true)
    setError('')
    setFeedback('')
    try {
      await manageGroupMembership({
        action: 'remove',
        studentUid: membership.userId,
        sourceGroupId: membership.groupId,
        reason: 'Removed by administrator',
      })
      setFeedback(`Removed ${membership.memberName} from group (history preserved).`)
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  const handleTransferSubmit = async (e) => {
    e.preventDefault()
    if (!transferTarget || !transferGroupId) return
    setBusy(true)
    setError('')
    setFeedback('')
    try {
      await manageGroupMembership({
        action: 'transfer',
        studentUid: transferTarget.userId,
        sourceGroupId: transferTarget.groupId,
        targetGroupId: transferGroupId,
        allowCapacityOverride: transferOverride,
        reason: 'Transferred by administrator',
      })
      setFeedback(`Transferred ${transferTarget.memberName} cleanly.`)
      setTransferTarget(null)
      setTransferGroupId('')
      setTransferOverride(false)
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  const currentRosterMembers = rosterGroup ? membershipsByGroup.get(rosterGroup.id) || [] : []
  const activeMemberIds = new Set(memberships.map((m) => m.userId))
  const assignableStudents = activeStudents.filter((s) => !activeMemberIds.has(s.uid))
  const activeGroups = groups.filter((g) => g.status === 'active')

  const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-white/15 bg-white dark:bg-white/5 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-cyan-500/30'

  return (
    <AdminLayout
      darkMode={darkMode}
      setDarkMode={setDarkMode}
      title="Group Management"
      subtitle="Create groups, assign one Group Leader per group, and manage student memberships"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-gray-600 dark:text-gray-400">
            Active groups: <strong>{activeGroups.length}</strong> · Total memberships:{' '}
            <strong>{memberships.length}</strong>
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 shadow-md shadow-cyan-500/20 cursor-pointer"
          >
            <FolderPlus className="w-4 h-4" />
            <span>Create Group</span>
          </button>
        </div>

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

        {loading ? (
          <div className="p-10 text-center text-sm text-gray-500 dark:text-gray-400">
            Loading groups…
          </div>
        ) : groups.length === 0 ? (
          <div className="p-10 text-center rounded-2xl bg-white/80 dark:bg-gray-900/60 border border-gray-200 dark:border-white/10 text-sm text-gray-500 dark:text-gray-400">
            No groups created yet. Click <strong>Create Group</strong> to get started.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {groups.map((g) => {
              const leader = g.leaderUid ? userMap.get(g.leaderUid) : null
              const roster = membershipsByGroup.get(g.id) || []
              const isActive = g.status === 'active'
              return (
                <div
                  key={g.id}
                  className="p-6 rounded-2xl bg-white/85 dark:bg-gray-900/65 border border-gray-200/80 dark:border-white/10 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-base font-bold text-gray-900 dark:text-white">
                          {g.name}
                        </h2>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            isActive
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-gray-500/15 text-gray-600 dark:text-gray-300'
                          }`}
                        >
                          {g.status}
                        </span>
                        {g.isPublished && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-cyan-500/15 text-cyan-700 dark:text-cyan-300">
                            Published
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-cyan-600 dark:text-cyan-400 font-semibold mt-0.5">
                        {g.track}
                      </p>
                    </div>

                    <span className="px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-bold">
                      {roster.length} / {g.capacity}
                    </span>
                  </div>

                  <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                    {g.description}
                  </p>

                  <div className="text-xs text-gray-600 dark:text-gray-400">
                    <strong>Leader:</strong>{' '}
                    {leader ? `${leader.fullName} (@${leader.username})` : 'Unassigned'}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-200/80 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => setRosterGroup(g)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-cyan-500 to-blue-600 cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>Members ({roster.length})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditModal(g)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-200 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggleGroupStatus(g)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                        isActive
                          ? 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-500/30'
                          : 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-500/30'
                      }`}
                    >
                      {isActive ? <Power className="w-3.5 h-3.5" /> : <RotateCcw className="w-3.5 h-3.5" />}
                      <span>{isActive ? 'Deactivate' : 'Reactivate'}</span>
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Create / Edit Group Modal */}
      <Modal
        isOpen={groupModalOpen}
        onClose={() => setGroupModalOpen(false)}
        title={editingGroup ? `Edit ${editingGroup.name}` : 'Create Community Group'}
        subtitle="One Group Leader can lead one active group"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleGroupSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="grp-name" className="block text-xs font-semibold mb-1">
              Group Name
            </label>
            <input
              id="grp-name"
              type="text"
              required
              minLength={3}
              maxLength={80}
              value={groupForm.name}
              onChange={(e) => setGroupForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g., Full-Stack Builders Alpha"
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="grp-track" className="block text-xs font-semibold mb-1">
                Technical Track
              </label>
              <select
                id="grp-track"
                value={groupForm.track}
                onChange={(e) => setGroupForm((f) => ({ ...f, track: e.target.value }))}
                className={inputCls}
              >
                {GROUP_TRACKS.map((t) => (
                  <option key={t} value={t} className="bg-white dark:bg-gray-900">
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="grp-cap" className="block text-xs font-semibold mb-1">
                Capacity
              </label>
              <input
                id="grp-cap"
                type="number"
                min={1}
                max={100}
                required
                value={groupForm.capacity}
                onChange={(e) => setGroupForm((f) => ({ ...f, capacity: e.target.value }))}
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label htmlFor="grp-leader" className="block text-xs font-semibold mb-1">
              Assigned Group Leader
            </label>
            <select
              id="grp-leader"
              value={groupForm.leaderUid}
              onChange={(e) => setGroupForm((f) => ({ ...f, leaderUid: e.target.value }))}
              className={inputCls}
            >
              <option value="" className="bg-white dark:bg-gray-900">
                Unassigned (set later)
              </option>
              {activeLeaders.map((l) => {
                const leadsOther =
                  Array.isArray(l.managedGroupIds) &&
                  l.managedGroupIds.some((gid) => gid !== editingGroup?.id)
                return (
                  <option
                    key={l.uid}
                    value={l.uid}
                    disabled={leadsOther}
                    className="bg-white dark:bg-gray-900"
                  >
                    {l.fullName} (@{l.username}){leadsOther ? ' — Already leading another group' : ''}
                  </option>
                )
              })}
            </select>
          </div>

          <div>
            <label htmlFor="grp-desc" className="block text-xs font-semibold mb-1">
              Group Description
            </label>
            <textarea
              id="grp-desc"
              rows={3}
              required
              minLength={10}
              maxLength={600}
              value={groupForm.description}
              onChange={(e) => setGroupForm((f) => ({ ...f, description: e.target.value }))}
              className={inputCls}
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={() => setGroupModalOpen(false)}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-gray-100 dark:bg-white/10 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-cyan-500 to-blue-600 cursor-pointer disabled:opacity-50"
            >
              {editingGroup ? 'Save Group' : 'Create Group'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Roster & Membership Management Modal */}
      <Modal
        isOpen={Boolean(rosterGroup)}
        onClose={() => setRosterGroup(null)}
        title={rosterGroup ? `${rosterGroup.name} — Members` : 'Group Members'}
        subtitle={
          rosterGroup ? `${currentRosterMembers.length} / ${rosterGroup.capacity} assigned` : ''
        }
        maxWidth="max-w-xl"
      >
        {rosterGroup && (
          <div className="space-y-5">
            {rosterGroup.status === 'active' && (
              <form onSubmit={handleAssignStudent} className="space-y-3 p-4 rounded-xl bg-slate-50 dark:bg-white/5 border border-gray-200 dark:border-white/10">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300">
                  Assign Student to Group
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={assignStudentUid}
                    onChange={(e) => setAssignStudentUid(e.target.value)}
                    className={`${inputCls} flex-1`}
                    required
                  >
                    <option value="" className="bg-white dark:bg-gray-900">
                      Select active student…
                    </option>
                    {assignableStudents.map((s) => (
                      <option key={s.uid} value={s.uid} className="bg-white dark:bg-gray-900">
                        {s.fullName} (@{s.username}) — {s.academicYear}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    disabled={busy || !assignStudentUid}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-cyan-600 hover:bg-cyan-500 cursor-pointer disabled:opacity-50"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Assign</span>
                  </button>
                </div>
                <label className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={assignOverride}
                    onChange={(e) => setAssignOverride(e.target.checked)}
                  />
                  <span>Allow capacity override if group is full</span>
                </label>
              </form>
            )}

            <div className="max-h-72 overflow-y-auto divide-y divide-gray-200 dark:divide-white/10 border border-gray-200 dark:border-white/10 rounded-xl">
              {currentRosterMembers.length === 0 ? (
                <div className="p-6 text-center text-xs text-gray-500 dark:text-gray-400">
                  No students assigned to this group yet.
                </div>
              ) : (
                currentRosterMembers.map((m) => (
                  <div key={m.id} className="p-3.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-gray-900 dark:text-white">
                        {m.memberName}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        @{m.memberUsername} · {m.memberDepartment} ({m.memberAcademicYear})
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setTransferTarget(m)
                          setTransferGroupId('')
                          setTransferOverride(false)
                        }}
                        title="Transfer to another group"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 cursor-pointer"
                      >
                        <ArrowRightLeft className="w-3.5 h-3.5" />
                        <span>Transfer</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleRemoveMember(m)}
                        title="Remove from group"
                        className="p-1.5 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Transfer Modal */}
      <Modal
        isOpen={Boolean(transferTarget)}
        onClose={() => setTransferTarget(null)}
        title="Transfer Student Membership"
        subtitle={transferTarget ? `Moving ${transferTarget.memberName}` : ''}
      >
        <form onSubmit={handleTransferSubmit} className="space-y-4">
          <div>
            <label htmlFor="tx-group" className="block text-xs font-semibold mb-1">
              Destination Active Group
            </label>
            <select
              id="tx-group"
              value={transferGroupId}
              onChange={(e) => setTransferGroupId(e.target.value)}
              className={inputCls}
              required
            >
              <option value="" className="bg-white dark:bg-gray-900">
                Select target group…
              </option>
              {activeGroups
                .filter((g) => g.id !== transferTarget?.groupId)
                .map((g) => (
                  <option key={g.id} value={g.id} className="bg-white dark:bg-gray-900">
                    {g.name} ({(membershipsByGroup.get(g.id) || []).length}/{g.capacity})
                  </option>
                ))}
            </select>
          </div>

          <label className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300 cursor-pointer">
            <input
              type="checkbox"
              checked={transferOverride}
              onChange={(e) => setTransferOverride(e.target.checked)}
            />
            <span>Allow capacity override if destination group is full</span>
          </label>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setTransferTarget(null)}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-gray-100 dark:bg-white/10 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || !transferGroupId}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-500 cursor-pointer disabled:opacity-50"
            >
              Confirm Transfer
            </button>
          </div>
        </form>
      </Modal>
    </AdminLayout>
  )
}
