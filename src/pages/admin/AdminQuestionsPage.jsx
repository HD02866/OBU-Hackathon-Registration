import { useEffect, useMemo, useState } from 'react'
import { AlertCircle, RefreshCw, Search, Send } from 'lucide-react'
import AdminLayout from '../../components/layout/AdminLayout.jsx'
import { ACCOUNT_STATUS, QUESTION_STATUSES, ROLES } from '../../config/constants.js'
import { subscribeToAllUsers } from '../../services/userService.js'
import {
  manageQuestion,
  replyQuestion,
  subscribeToAdminQuestions,
} from '../../services/questionService.js'
import { mapAuthError } from '../../services/authService.js'

export default function AdminQuestionsPage({ darkMode, setDarkMode }) {
  const [questions, setQuestions] = useState([])
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [retryTick, setRetryTick] = useState(0)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [replyDrafts, setReplyDrafts] = useState({})
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const u1 = subscribeToAdminQuestions(
      (l) => {
        setQuestions(l)
        setLoading(false)
      },
      (e) => {
        setError(mapAuthError(e))
        setLoading(false)
      }
    )
    const u2 = subscribeToAllUsers((l) => setUsers(l), (e) => setError(mapAuthError(e)))
    return () => {
      u1()
      u2()
    }
  }, [retryTick])

  const handleRetry = () => {
    setError('')
    setLoading(true)
    setRetryTick((t) => t + 1)
  }

  const activeLeaders = useMemo(
    () =>
      users.filter((u) => u.role === ROLES.LEADER && u.accountStatus === ACCOUNT_STATUS.ACTIVE),
    [users]
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return questions.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false
      if (!q) return true
      return (
        item.title?.toLowerCase().includes(q) ||
        item.authorName?.toLowerCase().includes(q) ||
        item.category?.toLowerCase().includes(q)
      )
    })
  }, [questions, search, statusFilter])

  const handleAssign = async (questionId, leaderUid) => {
    setBusy(true)
    setError('')
    try {
      await manageQuestion({ action: 'assign', questionId, leaderUid: leaderUid || null })
      setFeedback(leaderUid ? 'Assigned to Group Leader.' : 'Unassigned leader.')
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  const handleStatus = async (questionId, status) => {
    setBusy(true)
    setError('')
    try {
      await manageQuestion({ action: 'status', questionId, status })
      setFeedback(`Updated status to ${status}.`)
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  const handleReply = async (questionId) => {
    const body = (replyDrafts[questionId] || '').trim()
    if (!body) return
    setBusy(true)
    setError('')
    try {
      await replyQuestion({ questionId, body })
      setReplyDrafts((p) => ({ ...p, [questionId]: '' }))
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AdminLayout
      darkMode={darkMode}
      setDarkMode={setDarkMode}
      title="Questions & Suggestions Inbox"
      subtitle="Review student inquiries, assign to Group Leaders, reply, and track statuses"
    >
      <div className="space-y-5">
        {feedback && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-[#22C55E]/30 text-xs text-emerald-700 dark:text-[#22C55E]">
            {feedback}
          </div>
        )}
        {error && (
          <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-500/30 text-xs text-red-700 dark:text-red-300">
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

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, student, or category…"
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-300 dark:border-white/10 bg-white dark:bg-[#172033] text-xs"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-gray-300 dark:border-white/10 bg-white dark:bg-[#172033] text-xs"
          >
            <option value="all" className="bg-white dark:bg-[#111827]">
              All Statuses
            </option>
            {QUESTION_STATUSES.map((s) => (
              <option key={s} value={s} className="bg-white dark:bg-[#111827]">
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-3">
          {loading ? (
            <div className="p-8 text-center rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200 dark:border-white/10 text-xs text-gray-500 dark:text-[#94A3B8]">
              Loading student questions &amp; suggestions…
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200 dark:border-white/10 text-xs text-gray-500 dark:text-[#94A3B8]">
              No matching requests found.
            </div>
          ) : (
            filtered.map((q) => (
              <article
                key={q.id}
                className="p-5 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 space-y-3"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 dark:text-[#F8FAFC]">{q.title}</h3>
                    <p className="text-[11px] text-gray-500 dark:text-[#94A3B8]">
                      By {q.authorName} (@{q.authorUsername}) · {q.category}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <select
                      aria-label={`Assign leader for ${q.title}`}
                      value={q.assignedLeaderUid || ''}
                      disabled={busy}
                      onChange={(e) => handleAssign(q.id, e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl border border-gray-300 dark:border-white/10 bg-white dark:bg-[#172033] text-xs"
                    >
                      <option value="" className="bg-white dark:bg-[#111827]">
                        Unassigned
                      </option>
                      {activeLeaders.map((l) => (
                        <option key={l.uid} value={l.uid} className="bg-white dark:bg-[#111827]">
                          Leader: {l.fullName}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label={`Status for ${q.title}`}
                      value={q.status}
                      disabled={busy}
                      onChange={(e) => handleStatus(q.id, e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl border border-gray-300 dark:border-white/10 bg-white dark:bg-[#172033] text-xs font-bold"
                    >
                      {QUESTION_STATUSES.map((s) => (
                        <option key={s} value={s} className="bg-white dark:bg-[#111827]">
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <p className="text-xs text-gray-600 dark:text-[#94A3B8]">{q.description}</p>

                {(q.replies || []).length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-gray-200 dark:border-white/10">
                    {q.replies.map((r) => (
                      <div key={r.id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#172033] text-xs">
                        <p className="font-bold text-[#00D4FF]">
                          {r.authorName} ({r.authorRole})
                        </p>
                        <p>{r.body}</p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={replyDrafts[q.id] || ''}
                    onChange={(e) => setReplyDrafts((p) => ({ ...p, [q.id]: e.target.value }))}
                    placeholder="Write an official admin reply…"
                    className="flex-1 px-3 py-2 rounded-xl border border-gray-300 dark:border-white/10 bg-white dark:bg-[#172033] text-xs"
                  />
                  <button
                    type="button"
                    disabled={busy || !(replyDrafts[q.id] || '').trim()}
                    onClick={() => handleReply(q.id)}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#00D4FF] text-[#080D18] cursor-pointer inline-flex items-center gap-1 disabled:opacity-40"
                  >
                    <Send className="w-3.5 h-3.5" /> Reply
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    </AdminLayout>
  )
}
