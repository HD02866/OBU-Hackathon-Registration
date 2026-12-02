import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  Archive,
  Ban,
  CheckCircle2,
  Eye,
  Pencil,
  RotateCcw,
  Search,
  XCircle,
} from 'lucide-react'
import AdminLayout from '../../components/layout/AdminLayout.jsx'
import Modal from '../../components/ui/Modal.jsx'
import {
  ACADEMIC_YEARS,
  ACCOUNT_STATUS,
  DEPARTMENTS,
  ROLES,
} from '../../config/constants.js'
import { useAuth } from '../../hooks/useAuth.js'
import {
  adminUpdateStudentProfile,
  reviewPendingRegistration,
  subscribeToAllUsers,
  subscribeToLegacyStudents,
  updateUserRoleAndStatus,
} from '../../services/userService.js'
import { mapAuthError } from '../../services/authService.js'

const STATUS_BADGE = {
  pending: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  active: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  suspended: 'bg-red-500/15 text-red-700 dark:text-red-300',
  inactive: 'bg-gray-500/15 text-gray-700 dark:text-gray-300',
  rejected: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
}

export default function AdminStudentsPage({ darkMode, setDarkMode }) {
  const { currentUser } = useAuth()
  const [tab, setTab] = useState('community') // 'community' | 'legacy'
  const [users, setUsers] = useState([])
  const [legacyStudents, setLegacyStudents] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [deptFilter, setDeptFilter] = useState('all')
  const [yearFilter, setYearFilter] = useState('all')
  const [roleFilter, setRoleFilter] = useState('all')

  const [busyUid, setBusyUid] = useState(null)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  const [viewUser, setViewUser] = useState(null)
  const [editUser, setEditUser] = useState(null)
  const [editForm, setEditForm] = useState({
    fullName: '',
    department: '',
    academicYear: '',
    bio: '',
  })
  const [rejectTarget, setRejectTarget] = useState(null)
  const [rejectReason, setRejectReason] = useState('')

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

    const unsubLegacy = subscribeToLegacyStudents(
      (list) => setLegacyStudents(list),
      () => {}
    )

    return () => {
      unsubUsers()
      unsubLegacy()
    }
  }, [])

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase()
    return users.filter((u) => {
      if (statusFilter !== 'all' && u.accountStatus !== statusFilter) return false
      if (deptFilter !== 'all' && u.department !== deptFilter) return false
      if (yearFilter !== 'all' && u.academicYear !== yearFilter) return false
      if (roleFilter !== 'all' && u.role !== roleFilter) return false
      if (!q) return true
      return (
        u.fullName?.toLowerCase().includes(q) ||
        u.username?.toLowerCase().includes(q) ||
        u.studentId?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q)
      )
    })
  }, [users, search, statusFilter, deptFilter, yearFilter, roleFilter])

  const openEditModal = (u) => {
    setEditUser(u)
    setEditForm({
      fullName: u.fullName || '',
      department: u.department || DEPARTMENTS[0],
      academicYear: u.academicYear || ACADEMIC_YEARS[0],
      bio: u.bio || '',
    })
  }

  const handleApprove = async (u) => {
    setBusyUid(u.uid)
    setError('')
    setFeedback('')
    try {
      await reviewPendingRegistration({ targetUid: u.uid, decision: 'approve' })
      setFeedback(`Approved ${u.fullName} (@${u.username}).`)
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusyUid(null)
    }
  }

  const handleRejectSubmit = async (e) => {
    e.preventDefault()
    if (!rejectTarget) return
    setBusyUid(rejectTarget.uid)
    setError('')
    setFeedback('')
    try {
      await reviewPendingRegistration({
        targetUid: rejectTarget.uid,
        decision: 'reject',
        reason: rejectReason,
      })
      setFeedback(`Rejected registration for ${rejectTarget.fullName}.`)
      setRejectTarget(null)
      setRejectReason('')
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusyUid(null)
    }
  }

  const handleStatusChange = async (u, nextStatus) => {
    setBusyUid(u.uid)
    setError('')
    setFeedback('')
    try {
      await updateUserRoleAndStatus({
        targetUid: u.uid,
        accountStatus: nextStatus,
        reason: `Admin status change to ${nextStatus}`,
      })
      setFeedback(`Updated ${u.fullName}'s account status to ${nextStatus}.`)
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusyUid(null)
    }
  }

  const handleEditSave = async (e) => {
    e.preventDefault()
    if (!editUser) return
    setBusyUid(editUser.uid)
    setError('')
    setFeedback('')
    try {
      await adminUpdateStudentProfile({ targetUid: editUser.uid, ...editForm })
      setFeedback(`Updated profile information for ${editForm.fullName}.`)
      setEditUser(null)
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusyUid(null)
    }
  }

  const inputCls =
    'px-3 py-2 rounded-xl border border-gray-300 dark:border-white/15 bg-white dark:bg-white/5 text-sm text-gray-900 dark:text-gray-100 outline-none focus:ring-2 focus:ring-cyan-500/30'

  return (
    <AdminLayout
      darkMode={darkMode}
      setDarkMode={setDarkMode}
      title="Student Management"
      subtitle="Search, review registrations, manage account status & permitted profiles"
    >
      <div className="space-y-5">
        {/* Tabs */}
        <div className="flex items-center gap-2 border-b border-gray-200 dark:border-white/10 pb-3">
          <button
            type="button"
            onClick={() => setTab('community')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              tab === 'community'
                ? 'bg-cyan-500 text-white'
                : 'bg-white/80 dark:bg-white/5 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-white/10'
            }`}
          >
            Community Accounts ({users.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('legacy')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              tab === 'legacy'
                ? 'bg-blue-600 text-white'
                : 'bg-white/80 dark:bg-white/5 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-white/10'
            }`}
          >
            <Archive className="w-3.5 h-3.5" />
            <span>Legacy Hackathon Archive ({legacyStudents.length})</span>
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

        {tab === 'community' ? (
          <>
            {/* Filters */}
            <div className="p-4 rounded-2xl bg-white/85 dark:bg-gray-900/65 border border-gray-200/80 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="relative lg:col-span-2">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, username, Student ID, or email…"
                  className={`${inputCls} w-full pl-9`}
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by status"
                className={inputCls}
              >
                <option value="all" className="bg-white dark:bg-gray-900">All Statuses</option>
                {Object.values(ACCOUNT_STATUS).map((st) => (
                  <option key={st} value={st} className="bg-white dark:bg-gray-900">
                    {st}
                  </option>
                ))}
              </select>

              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                aria-label="Filter by department"
                className={inputCls}
              >
                <option value="all" className="bg-white dark:bg-gray-900">All Departments</option>
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d} className="bg-white dark:bg-gray-900">
                    {d}
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={yearFilter}
                  onChange={(e) => setYearFilter(e.target.value)}
                  aria-label="Filter by year"
                  className={inputCls}
                >
                  <option value="all" className="bg-white dark:bg-gray-900">All Years</option>
                  {ACADEMIC_YEARS.map((y) => (
                    <option key={y} value={y} className="bg-white dark:bg-gray-900">
                      {y}
                    </option>
                  ))}
                </select>

                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  aria-label="Filter by role"
                  className={inputCls}
                >
                  <option value="all" className="bg-white dark:bg-gray-900">All Roles</option>
                  {Object.values(ROLES).map((r) => (
                    <option key={r} value={r} className="bg-white dark:bg-gray-900">
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Users Table */}
            <div className="rounded-2xl bg-white/85 dark:bg-gray-900/65 border border-gray-200/80 dark:border-white/10 overflow-hidden">
              {loading ? (
                <div className="p-10 text-center text-sm text-gray-500 dark:text-gray-400">
                  Loading community accounts…
                </div>
              ) : filteredUsers.length === 0 ? (
                <div className="p-10 text-center text-sm text-gray-500 dark:text-gray-400">
                  No users match the selected filters.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-100/80 dark:bg-white/5 border-b border-gray-200 dark:border-white/10 text-xs uppercase text-gray-500 dark:text-gray-400">
                      <tr>
                        <th className="px-4 py-3">Member</th>
                        <th className="px-4 py-3">Student ID</th>
                        <th className="px-4 py-3">Department &amp; Year</th>
                        <th className="px-4 py-3">Role / Status</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 dark:divide-white/10">
                      {filteredUsers.map((u) => {
                        const isSelf = u.uid === currentUser?.uid
                        return (
                          <tr key={u.uid} className="hover:bg-slate-50/80 dark:hover:bg-white/5">
                            <td className="px-4 py-3.5">
                              <p className="font-bold text-gray-900 dark:text-white">{u.fullName}</p>
                              <p className="text-xs text-gray-500 dark:text-gray-400">
                                @{u.username} · {u.email}
                              </p>
                            </td>
                            <td className="px-4 py-3.5 font-mono text-xs text-gray-700 dark:text-gray-300">
                              {u.studentId}
                            </td>
                            <td className="px-4 py-3.5 text-xs text-gray-600 dark:text-gray-300">
                              <p>{u.department}</p>
                              <p className="text-gray-500 dark:text-gray-400">{u.academicYear}</p>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold uppercase bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-300">
                                  {u.role}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                                    STATUS_BADGE[u.accountStatus] || STATUS_BADGE.inactive
                                  }`}
                                >
                                  {u.accountStatus}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex items-center justify-end gap-1.5 flex-wrap">
                                <button
                                  type="button"
                                  onClick={() => setViewUser(u)}
                                  title="View profile"
                                  className="p-1.5 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10 cursor-pointer"
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditModal(u)}
                                  title="Edit academic/profile info"
                                  className="p-1.5 rounded-lg text-cyan-600 dark:text-cyan-400 hover:bg-cyan-50 dark:hover:bg-cyan-500/15 cursor-pointer"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>

                                {u.accountStatus === ACCOUNT_STATUS.PENDING && (
                                  <>
                                    <button
                                      type="button"
                                      disabled={busyUid === u.uid}
                                      onClick={() => handleApprove(u)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 cursor-pointer disabled:opacity-50"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      <span>Approve</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busyUid === u.uid}
                                      onClick={() => {
                                        setRejectTarget(u)
                                        setRejectReason('')
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-500/30 cursor-pointer disabled:opacity-50"
                                    >
                                      <XCircle className="w-3.5 h-3.5" />
                                      <span>Reject</span>
                                    </button>
                                  </>
                                )}

                                {!isSelf && u.accountStatus === ACCOUNT_STATUS.ACTIVE && (
                                  <button
                                    type="button"
                                    disabled={busyUid === u.uid}
                                    onClick={() => handleStatusChange(u, ACCOUNT_STATUS.SUSPENDED)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-500/30 cursor-pointer disabled:opacity-50"
                                  >
                                    <Ban className="w-3.5 h-3.5" />
                                    <span>Suspend</span>
                                  </button>
                                )}

                                {!isSelf &&
                                  (u.accountStatus === ACCOUNT_STATUS.SUSPENDED ||
                                    u.accountStatus === ACCOUNT_STATUS.INACTIVE) && (
                                    <button
                                      type="button"
                                      disabled={busyUid === u.uid}
                                      onClick={() => handleStatusChange(u, ACCOUNT_STATUS.ACTIVE)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-500/30 cursor-pointer disabled:opacity-50"
                                    >
                                      <RotateCcw className="w-3.5 h-3.5" />
                                      <span>Reactivate</span>
                                    </button>
                                  )}
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        ) : (
          /* Preserved Read-Only Legacy Students Archive */
          <div className="rounded-2xl bg-white/85 dark:bg-gray-900/65 border border-gray-200/80 dark:border-white/10 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200 dark:border-white/10">
              <h2 className="text-base font-bold text-gray-900 dark:text-white">
                Legacy Hackathon Registrations (`students` collection)
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Read-only preserved records from the legacy hackathon registration app.
              </p>
            </div>
            {legacyStudents.length === 0 ? (
              <div className="p-8 text-center text-sm text-gray-500 dark:text-gray-400">
                No legacy hackathon records found.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-100/80 dark:bg-white/5 border-b border-gray-200 dark:border-white/10 text-xs uppercase text-gray-500 dark:text-gray-400">
                    <tr>
                      <th className="px-4 py-3">Name</th>
                      <th className="px-4 py-3">Student ID</th>
                      <th className="px-4 py-3">Department</th>
                      <th className="px-4 py-3">Year</th>
                      <th className="px-4 py-3">Email</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-white/10">
                    {legacyStudents.map((s) => (
                      <tr key={s.id}>
                        <td className="px-4 py-3 font-semibold text-gray-900 dark:text-white">{s.name}</td>
                        <td className="px-4 py-3 font-mono text-xs">{s.studentId}</td>
                        <td className="px-4 py-3 text-xs">{s.department}</td>
                        <td className="px-4 py-3 text-xs">{s.year}</td>
                        <td className="px-4 py-3 text-xs text-gray-500 dark:text-gray-400">{s.email}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* View Modal */}
      <Modal
        isOpen={Boolean(viewUser)}
        onClose={() => setViewUser(null)}
        title={viewUser?.fullName || 'Student Profile'}
        subtitle={viewUser ? `@${viewUser.username} · ${viewUser.role}` : ''}
      >
        {viewUser && (
          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-gray-500 dark:text-gray-400">Student ID</p>
                <p className="font-mono font-bold">{viewUser.studentId}</p>
              </div>
              <div>
                <p className="text-gray-500 dark:text-gray-400">Account Status</p>
                <p className="font-bold uppercase">{viewUser.accountStatus}</p>
              </div>
              <div>
                <p className="text-gray-500 dark:text-gray-400">Department</p>
                <p className="font-semibold">{viewUser.department}</p>
              </div>
              <div>
                <p className="text-gray-500 dark:text-gray-400">Academic Year</p>
                <p className="font-semibold">{viewUser.academicYear}</p>
              </div>
            </div>
            <div className="text-xs">
              <p className="text-gray-500 dark:text-gray-400">Email</p>
              <p className="font-semibold">{viewUser.email}</p>
            </div>
            <div className="text-xs">
              <p className="text-gray-500 dark:text-gray-400">Bio</p>
              <p className="text-gray-700 dark:text-gray-200 mt-0.5">
                {viewUser.bio || 'No bio provided.'}
              </p>
            </div>
          </div>
        )}
      </Modal>

      {/* Edit Profile Modal */}
      <Modal
        isOpen={Boolean(editUser)}
        onClose={() => setEditUser(null)}
        title="Edit Academic & Profile Info"
        subtitle={editUser ? `${editUser.fullName} (@${editUser.username})` : ''}
      >
        <form onSubmit={handleEditSave} className="space-y-4">
          <div>
            <label htmlFor="edit-fullname" className="block text-xs font-semibold mb-1">
              Full Name
            </label>
            <input
              id="edit-fullname"
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={editForm.fullName}
              onChange={(e) => setEditForm((f) => ({ ...f, fullName: e.target.value }))}
              className={`${inputCls} w-full`}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="edit-dept" className="block text-xs font-semibold mb-1">
                Department
              </label>
              <select
                id="edit-dept"
                value={editForm.department}
                onChange={(e) => setEditForm((f) => ({ ...f, department: e.target.value }))}
                className={`${inputCls} w-full`}
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d} className="bg-white dark:bg-gray-900">
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="edit-year" className="block text-xs font-semibold mb-1">
                Academic Year
              </label>
              <select
                id="edit-year"
                value={editForm.academicYear}
                onChange={(e) => setEditForm((f) => ({ ...f, academicYear: e.target.value }))}
                className={`${inputCls} w-full`}
              >
                {ACADEMIC_YEARS.map((y) => (
                  <option key={y} value={y} className="bg-white dark:bg-gray-900">
                    {y}
                  </option>
                ))}
                {editForm.academicYear === 'Staff' && (
                  <option value="Staff" className="bg-white dark:bg-gray-900">
                    Staff
                  </option>
                )}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="edit-bio" className="block text-xs font-semibold mb-1">
              Bio
            </label>
            <textarea
              id="edit-bio"
              rows={3}
              maxLength={300}
              value={editForm.bio}
              onChange={(e) => setEditForm((f) => ({ ...f, bio: e.target.value }))}
              className={`${inputCls} w-full`}
            />
          </div>

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={() => setEditUser(null)}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-gray-100 dark:bg-white/10 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busyUid === editUser?.uid}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-cyan-500 to-blue-600 cursor-pointer disabled:opacity-50"
            >
              Save Changes
            </button>
          </div>
        </form>
      </Modal>

      {/* Reject Modal */}
      <Modal
        isOpen={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Reject Registration"
        subtitle={rejectTarget ? `${rejectTarget.fullName} (@${rejectTarget.username})` : ''}
      >
        <form onSubmit={handleRejectSubmit} className="space-y-4">
          <textarea
            rows={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Optional rejection reason shown to applicant…"
            className={`${inputCls} w-full`}
          />
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setRejectTarget(null)}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-gray-100 dark:bg-white/10 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busyUid === rejectTarget?.uid}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white bg-red-600 hover:bg-red-500 cursor-pointer disabled:opacity-50"
            >
              Confirm Reject
            </button>
          </div>
        </form>
      </Modal>
    </AdminLayout>
  )
}
