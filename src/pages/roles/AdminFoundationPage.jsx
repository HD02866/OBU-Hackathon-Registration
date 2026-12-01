import { useEffect, useState } from 'react'
import {
  AlertCircle,
  Archive,
  CheckCircle2,
  Clock,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import PortalLayout from '../../components/layout/PortalLayout.jsx'
import StatsCard from '../../components/shared/StatsCard.jsx'
import Modal from '../../components/ui/Modal.jsx'
import { useAuth } from '../../hooks/useAuth.js'
import {
  getLegacyStudentsCount,
  reviewPendingRegistration,
  subscribeToPendingUsers,
} from '../../services/userService.js'
import { mapAuthError } from '../../services/authService.js'

export default function AdminFoundationPage({ darkMode, setDarkMode }) {
  const { profile, role, accountStatus } = useAuth()
  const [pendingUsers, setPendingUsers] = useState([])
  const [loadingPending, setLoadingPending] = useState(true)
  const [legacyCount, setLegacyCount] = useState('—')
  const [error, setError] = useState('')
  const [actionMsg, setActionMsg] = useState('')
  const [busyUid, setBusyUid] = useState(null)
  const [rejectTarget, setRejectTarget] = useState(null)
  const [rejectReason, setRejectReason] = useState('')

  useEffect(() => {
    const unsub = subscribeToPendingUsers(
      (users) => {
        setPendingUsers(users)
        setLoadingPending(false)
      },
      (err) => {
        setError(mapAuthError(err))
        setLoadingPending(false)
      }
    )

    getLegacyStudentsCount()
      .then((count) => setLegacyCount(count))
      .catch(() => setLegacyCount('Protected'))

    return () => unsub()
  }, [])

  const handleApprove = async (user) => {
    setBusyUid(user.uid)
    setError('')
    setActionMsg('')
    try {
      await reviewPendingRegistration({ targetUid: user.uid, decision: 'approve' })
      setActionMsg(`Approved ${user.fullName} (@${user.username}). Account is now active.`)
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusyUid(null)
    }
  }

  const handleRejectConfirm = async (e) => {
    e.preventDefault()
    if (!rejectTarget) return
    setBusyUid(rejectTarget.uid)
    setError('')
    setActionMsg('')
    try {
      await reviewPendingRegistration({
        targetUid: rejectTarget.uid,
        decision: 'reject',
        reason: rejectReason,
      })
      setActionMsg(`Declined registration for ${rejectTarget.fullName}.`)
      setRejectTarget(null)
      setRejectReason('')
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusyUid(null)
    }
  }

  return (
    <PortalLayout darkMode={darkMode} setDarkMode={setDarkMode} title="Admin Console (Phase 1 Foundation)">
      <div className="space-y-6">
        <div className="p-6 rounded-2xl bg-white/85 dark:bg-gray-900/65 border border-gray-200/80 dark:border-white/10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl font-black text-gray-900 dark:text-white">
                Administrator Foundation
              </h1>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                Signed in as <strong>{profile?.fullName}</strong> · Verified Role:{' '}
                <code className="px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 text-xs font-bold">
                  {role}
                </code>{' '}
                · Status:{' '}
                <code className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                  {accountStatus}
                </code>
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatsCard
            icon={Clock}
            label="Pending Registrations"
            value={loadingPending ? '…' : pendingUsers.length}
            color="amber"
          />
          <StatsCard
            icon={Archive}
            label="Preserved Legacy Hackathon Records"
            value={legacyCount}
            color="blue"
          />
          <StatsCard
            icon={ShieldCheck}
            label="Security Enforcement"
            value="Rules + Claims"
            color="emerald"
          />
        </div>

        {actionMsg && (
          <div className="flex items-center gap-2.5 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-900/25 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-sm">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{actionMsg}</span>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2.5 p-4 rounded-xl bg-red-50 dark:bg-red-900/25 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Minimal Phase 1 Registration Approval Queue */}
        <section className="rounded-2xl bg-white/85 dark:bg-gray-900/65 border border-gray-200/80 dark:border-white/10 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 dark:border-white/10 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-gray-900 dark:text-white">
                Pending Registration Approvals
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Minimal Phase 1 approval queue (pending → active / rejected via Cloud Function)
              </p>
            </div>
          </div>

          {loadingPending ? (
            <div className="p-10 text-center text-sm text-gray-500 dark:text-gray-400">
              Loading pending registrations…
            </div>
          ) : pendingUsers.length === 0 ? (
            <div className="p-10 text-center text-sm text-gray-500 dark:text-gray-400">
              No pending registration requests right now.
            </div>
          ) : (
            <div className="divide-y divide-gray-200 dark:divide-white/10">
              {pendingUsers.map((u) => (
                <div
                  key={u.uid}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-gray-900 dark:text-white">
                        {u.fullName}
                      </span>
                      <span className="text-xs font-mono text-cyan-600 dark:text-cyan-400">
                        @{u.username}
                      </span>
                      <span className="text-xs font-mono px-2 py-0.5 rounded bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-300">
                        {u.studentId}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600 dark:text-gray-400">
                      {u.department} · {u.academicYear} · {u.email}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyUid === u.uid}
                      onClick={() => handleApprove(u)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 transition-colors cursor-pointer disabled:opacity-50"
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
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/35 border border-red-200 dark:border-red-500/30 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="p-5 rounded-2xl bg-slate-100/80 dark:bg-white/5 border border-gray-200 dark:border-white/10 text-xs text-gray-600 dark:text-gray-400">
          <strong>Phase 2+ Modules Planned:</strong> Full Student Directory, Groups &amp; Leader
          Management, Announcements, Projects/Tasks, Activities, CMS, Analytics/Excel Reports,
          and Audit Log Viewer.
        </div>
      </div>

      <Modal
        isOpen={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Decline Registration"
        subtitle={rejectTarget ? `${rejectTarget.fullName} (@${rejectTarget.username})` : ''}
      >
        <form onSubmit={handleRejectConfirm} className="space-y-4">
          <div>
            <label
              htmlFor="reject-reason"
              className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5"
            >
              Reason (optional, shown to applicant)
            </label>
            <textarea
              id="reject-reason"
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g., Invalid Student ID or non-OBU applicant"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-white/15 bg-white dark:bg-white/5 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-cyan-500/30"
            />
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setRejectTarget(null)}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-200 cursor-pointer"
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
    </PortalLayout>
  )
}
