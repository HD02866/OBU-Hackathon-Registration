import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Pencil,
  Shield,
  UserMinus,
  UserPlus,
} from 'lucide-react'
import AdminLayout from '../../components/layout/AdminLayout.jsx'
import Modal from '../../components/ui/Modal.jsx'
import { ACCOUNT_STATUS, ROLES } from '../../config/constants.js'
import { subscribeToAllUsers, updateUserRoleAndStatus } from '../../services/userService.js'
import {
  subscribeToAllLeaderProfiles,
  upsertLeaderProfile,
} from '../../services/leaderService.js'
import { mapAuthError } from '../../services/authService.js'

export default function AdminLeadersPage({ darkMode, setDarkMode }) {
  const [users, setUsers] = useState([])
  const [leaderProfiles, setLeaderProfiles] = useState([])
  const [loading, setLoading] = useState(true)
  const [promoteUid, setPromoteUid] = useState('')
  const [busyUid, setBusyUid] = useState(null)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  const [editTarget, setEditTarget] = useState(null)
  const [form, setForm] = useState({
    introduction: '',
    skills: '',
    experience: '',
    photoUrl: '',
    groupDescription: '',
    capacity: 10,
    isAvailableForPreference: true,
  })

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

    const unsubProfiles = subscribeToAllLeaderProfiles(
      (list) => setLeaderProfiles(list),
      (err) => setError(mapAuthError(err))
    )

    return () => {
      unsubUsers()
      unsubProfiles()
    }
  }, [])

  const leaderProfileMap = useMemo(
    () => new Map(leaderProfiles.map((p) => [p.uid, p])),
    [leaderProfiles]
  )

  const leaders = useMemo(
    () => users.filter((u) => u.role === ROLES.LEADER),
    [users]
  )

  const eligibleStudents = useMemo(
    () =>
      users.filter(
        (u) => u.role === ROLES.STUDENT && u.accountStatus === ACCOUNT_STATUS.ACTIVE
      ),
    [users]
  )

  const handlePromote = async (e) => {
    e.preventDefault()
    if (!promoteUid) return
    setBusyUid(promoteUid)
    setError('')
    setFeedback('')
    try {
      await updateUserRoleAndStatus({
        targetUid: promoteUid,
        role: ROLES.LEADER,
        reason: 'Assigned Group Leader role by Admin',
      })
      setFeedback('Assigned Group Leader role. Edit their leader profile below to configure introduction & capacity.')
      setPromoteUid('')
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusyUid(null)
    }
  }

  const handleRemoveLeaderRole = async (leaderUser) => {
    setBusyUid(leaderUser.uid)
    setError('')
    setFeedback('')
    try {
      await updateUserRoleAndStatus({
        targetUid: leaderUser.uid,
        role: ROLES.STUDENT,
        reason: 'Removed Group Leader role by Admin',
      })
      setFeedback(`Removed Group Leader role from ${leaderUser.fullName}.`)
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusyUid(null)
    }
  }

  const openProfileModal = (leaderUser) => {
    const lp = leaderProfileMap.get(leaderUser.uid)
    setEditTarget(leaderUser)
    setForm({
      introduction: lp?.introduction || '',
      skills: Array.isArray(lp?.skills) ? lp.skills.join(', ') : '',
      experience: lp?.experience || '',
      photoUrl: lp?.photoUrl || leaderUser.profilePhotoUrl || '',
      groupDescription: lp?.groupDescription || '',
      capacity: lp?.capacity ?? 10,
      isAvailableForPreference: lp?.isAvailableForPreference ?? true,
    })
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    if (!editTarget) return
    setBusyUid(editTarget.uid)
    setError('')
    setFeedback('')
    try {
      await upsertLeaderProfile({
        targetUid: editTarget.uid,
        ...form,
        capacity: Number(form.capacity),
      })
      setFeedback(`Saved Group Leader profile for ${editTarget.fullName}.`)
      setEditTarget(null)
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusyUid(null)
    }
  }

  const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-white/15 bg-white dark:bg-white/5 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-cyan-500/30'

  return (
    <AdminLayout
      darkMode={darkMode}
      setDarkMode={setDarkMode}
      title="Group Leader Management"
      subtitle="Promote/demote leaders and configure introductions, skills, capacity & availability"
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

        {/* Assign Leader Role */}
        <section className="p-5 rounded-2xl bg-white/85 dark:bg-gray-900/65 border border-gray-200/80 dark:border-white/10">
          <h2 className="text-sm font-bold text-gray-900 dark:text-white mb-3">
            Assign Group Leader Role
          </h2>
          <form onSubmit={handlePromote} className="flex flex-col sm:flex-row gap-3">
            <select
              value={promoteUid}
              onChange={(e) => setPromoteUid(e.target.value)}
              className={`${inputCls} flex-1`}
              required
            >
              <option value="" className="bg-white dark:bg-gray-900">
                Select an active student to promote…
              </option>
              {eligibleStudents.map((s) => (
                <option key={s.uid} value={s.uid} className="bg-white dark:bg-gray-900">
                  {s.fullName} (@{s.username}) — {s.department} ({s.academicYear})
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={!promoteUid || busyUid === promoteUid}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 cursor-pointer disabled:opacity-50"
            >
              <UserPlus className="w-4 h-4" />
              <span>Promote to Leader</span>
            </button>
          </form>
        </section>

        {/* Leaders List */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {loading ? (
            <div className="md:col-span-2 p-10 text-center text-sm text-gray-500 dark:text-gray-400">
              Loading Group Leaders…
            </div>
          ) : leaders.length === 0 ? (
            <div className="md:col-span-2 p-10 text-center rounded-2xl bg-white/80 dark:bg-gray-900/60 border border-gray-200 dark:border-white/10 text-sm text-gray-500 dark:text-gray-400">
              No Group Leaders assigned yet. Promote an active student above.
            </div>
          ) : (
            leaders.map((leader) => {
              const lp = leaderProfileMap.get(leader.uid)
              return (
                <div
                  key={leader.uid}
                  className="p-6 rounded-2xl bg-white/85 dark:bg-gray-900/65 border border-gray-200/80 dark:border-white/10 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {lp?.photoUrl ? (
                        <img
                          src={lp.photoUrl}
                          alt={leader.fullName}
                          className="w-12 h-12 rounded-2xl object-cover border border-gray-200 dark:border-white/15"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white font-bold">
                          <Shield className="w-5 h-5" />
                        </div>
                      )}
                      <div>
                        <h3 className="text-base font-bold text-gray-900 dark:text-white">
                          {leader.fullName}
                        </h3>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          @{leader.username} · {leader.department}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold uppercase ${
                        lp?.isAvailableForPreference
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-gray-500/15 text-gray-600 dark:text-gray-300'
                      }`}
                    >
                      {lp?.isAvailableForPreference ? 'Published' : 'Unpublished'}
                    </span>
                  </div>

                  {lp ? (
                    <div className="space-y-2 text-xs text-gray-600 dark:text-gray-300">
                      <p>{lp.introduction}</p>
                      {lp.skills?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {lp.skills.map((skill) => (
                            <span
                              key={skill}
                              className="px-2 py-0.5 rounded-md bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 font-semibold"
                            >
                              {skill}
                            </span>
                          ))}
                        </div>
                      )}
                      <p className="text-gray-500 dark:text-gray-400">
                        Capacity: <strong>{lp.capacity}</strong> students ·{' '}
                        {lp.assignedGroupId ? 'Assigned to active group' : 'Not assigned to a group'}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-amber-600 dark:text-amber-400">
                      Leader profile not configured yet. Click Edit Profile to add introduction,
                      skills &amp; capacity.
                    </p>
                  )}

                  <div className="flex items-center gap-2 pt-2 border-t border-gray-200/80 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => openProfileModal(leader)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-cyan-500 to-blue-600 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit Leader Profile</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyUid === leader.uid}
                      onClick={() => handleRemoveLeaderRole(leader)}
                      className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-500/30 cursor-pointer disabled:opacity-50"
                    >
                      <UserMinus className="w-3.5 h-3.5" />
                      <span>Remove Role</span>
                    </button>
                  </div>
                </div>
              )
            })
          )}
        </section>
      </div>

      <Modal
        isOpen={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Configure Group Leader Profile"
        subtitle={editTarget ? `${editTarget.fullName} (@${editTarget.username})` : ''}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveProfile} className="space-y-3.5">
          <div>
            <label htmlFor="lp-intro" className="block text-xs font-semibold mb-1">
              Introduction
            </label>
            <textarea
              id="lp-intro"
              rows={3}
              required
              minLength={10}
              maxLength={600}
              value={form.introduction}
              onChange={(e) => setForm((f) => ({ ...f, introduction: e.target.value }))}
              placeholder="Introduce the leader's background and mentorship style…"
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="lp-skills" className="block text-xs font-semibold mb-1">
                Skills (comma-separated)
              </label>
              <input
                id="lp-skills"
                type="text"
                value={form.skills}
                onChange={(e) => setForm((f) => ({ ...f, skills: e.target.value }))}
                placeholder="React, Python, Cloud"
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor="lp-capacity" className="block text-xs font-semibold mb-1">
                Preferred Group Capacity
              </label>
              <input
                id="lp-capacity"
                type="number"
                min={1}
                max={100}
                required
                value={form.capacity}
                onChange={(e) => setForm((f) => ({ ...f, capacity: e.target.value }))}
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label htmlFor="lp-exp" className="block text-xs font-semibold mb-1">
              Experience
            </label>
            <textarea
              id="lp-exp"
              rows={2}
              maxLength={600}
              value={form.experience}
              onChange={(e) => setForm((f) => ({ ...f, experience: e.target.value }))}
              placeholder="Past projects, internships, or hackathon mentorship…"
              className={inputCls}
            />
          </div>

          <div>
            <label htmlFor="lp-group-desc" className="block text-xs font-semibold mb-1">
              Group Focus Description
            </label>
            <textarea
              id="lp-group-desc"
              rows={2}
              maxLength={600}
              value={form.groupDescription}
              onChange={(e) => setForm((f) => ({ ...f, groupDescription: e.target.value }))}
              placeholder="What students in this leader's group will learn and build…"
              className={inputCls}
            />
          </div>

          <div>
            <label htmlFor="lp-photo" className="block text-xs font-semibold mb-1">
              Photo URL (https:// optional)
            </label>
            <input
              id="lp-photo"
              type="url"
              value={form.photoUrl}
              onChange={(e) => setForm((f) => ({ ...f, photoUrl: e.target.value }))}
              placeholder="https://..."
              className={inputCls}
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={form.isAvailableForPreference}
              onChange={(e) =>
                setForm((f) => ({ ...f, isAvailableForPreference: e.target.checked }))
              }
              className="rounded"
            />
            <span>Available in Student Leader Preferences</span>
          </label>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={() => setEditTarget(null)}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-gray-100 dark:bg-white/10 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busyUid === editTarget?.uid}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-cyan-500 to-blue-600 cursor-pointer disabled:opacity-50"
            >
              Save Leader Profile
            </button>
          </div>
        </form>
      </Modal>
    </AdminLayout>
  )
}
