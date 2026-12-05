import { useEffect, useState } from 'react'
import { AlertCircle, HelpCircle, Plus, RefreshCw, RotateCcw, Send } from 'lucide-react'
import PortalLayout from '../../components/layout/PortalLayout.jsx'
import { QUESTION_CATEGORIES } from '../../config/constants.js'
import { useAuth } from '../../hooks/useAuth.js'
import {
  manageQuestion,
  replyQuestion,
  submitQuestion,
  subscribeToStudentQuestions,
} from '../../services/questionService.js'
import { mapAuthError } from '../../services/authService.js'

const STATUS_BADGE = {
  Submitted: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  'In Progress': 'bg-[#00D4FF]/15 text-cyan-700 dark:text-[#00D4FF]',
  Resolved: 'bg-[#22C55E]/15 text-emerald-700 dark:text-[#22C55E]',
  Reopened: 'bg-[#6366F1]/15 text-indigo-700 dark:text-indigo-300',
}

export default function StudentQuestionsPage({ darkMode, setDarkMode }) {
  const { currentUser } = useAuth()
  const [questions, setQuestions] = useState([])
  const [loading, setLoading] = useState(true)
  const [retryTick, setRetryTick] = useState(0)
  const [form, setForm] = useState({
    title: '',
    category: QUESTION_CATEGORIES[0],
    description: '',
  })
  const [replyDrafts, setReplyDrafts] = useState({})
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!currentUser?.uid) return undefined
    return subscribeToStudentQuestions(
      currentUser.uid,
      (list) => {
        setQuestions(list)
        setLoading(false)
      },
      (err) => {
        setError(mapAuthError(err))
        setLoading(false)
      }
    )
  }, [currentUser?.uid, retryTick])

  const handleRetry = () => {
    setError('')
    setLoading(true)
    setRetryTick((t) => t + 1)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    setFeedback('')
    try {
      await submitQuestion(form)
      setFeedback('Your question or suggestion was submitted.')
      setForm({ title: '', category: QUESTION_CATEGORIES[0], description: '' })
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
      setReplyDrafts((prev) => ({ ...prev, [questionId]: '' }))
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  const handleReopen = async (questionId) => {
    setBusy(true)
    setError('')
    try {
      await manageQuestion({ action: 'reopen', questionId })
      setFeedback('Request reopened.')
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-white/10 bg-white dark:bg-[#172033] text-xs text-gray-900 dark:text-[#F8FAFC] outline-none'

  return (
    <PortalLayout darkMode={darkMode} setDarkMode={setDarkMode} title="Questions & Suggestions">
      <div className="space-y-6">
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

        <section className="p-6 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 space-y-4">
          <h2 className="text-sm font-bold text-gray-900 dark:text-[#F8FAFC] flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#00D4FF]" />
            <span>Submit a Question or Suggestion</span>
          </h2>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                minLength={4}
                maxLength={140}
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Short title"
                className={inputCls}
              />
              <select
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                className={inputCls}
              >
                {QUESTION_CATEGORIES.map((c) => (
                  <option key={c} value={c} className="bg-white dark:bg-[#111827]">
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              required
              minLength={10}
              maxLength={2500}
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Describe your question or suggestion clearly…"
              className={inputCls}
            />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#00D4FF] text-[#080D18] cursor-pointer disabled:opacity-50"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>{busy ? 'Submitting…' : 'Submit Request'}</span>
            </button>
          </form>
        </section>

        <section className="space-y-3">
          <h2 className="text-sm font-bold text-gray-900 dark:text-[#F8FAFC]">
            My Submitted Requests ({questions.length})
          </h2>
          {loading ? (
            <div className="p-8 text-center rounded-2xl bg-white/85 dark:bg-[#111827] border border-gray-200 dark:border-white/10 text-xs text-gray-500 dark:text-[#94A3B8]">
              Loading your submitted requests…
            </div>
          ) : questions.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-white/85 dark:bg-[#111827] border border-gray-200 dark:border-white/10 text-xs text-gray-500 dark:text-[#94A3B8]">
              You have not submitted any questions or suggestions yet.
            </div>
          ) : (
            questions.map((q) => (
              <article
                key={q.id}
                className="p-5 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 dark:text-[#F8FAFC]">
                      {q.title}
                    </h3>
                    <p className="text-[11px] text-gray-500 dark:text-[#94A3B8]">
                      {q.category}
                      {q.assignedLeaderName ? ` · Assigned to ${q.assignedLeaderName}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        STATUS_BADGE[q.status] || 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      {q.status}
                    </span>
                    {q.status === 'Resolved' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleReopen(q.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#6366F1]/15 text-indigo-700 dark:text-indigo-300 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" /> Reopen
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-xs text-gray-600 dark:text-[#94A3B8] whitespace-pre-wrap">
                  {q.description}
                </p>

                {(q.replies || []).length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-gray-200 dark:border-white/10">
                    {q.replies.map((r) => (
                      <div
                        key={r.id}
                        className="p-3 rounded-xl bg-slate-50 dark:bg-[#172033] text-xs space-y-0.5"
                      >
                        <p className="font-bold text-cyan-700 dark:text-[#00D4FF]">
                          {r.authorName} ({r.authorRole})
                        </p>
                        <p className="text-gray-700 dark:text-[#F8FAFC]">{r.body}</p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={replyDrafts[q.id] || ''}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))
                    }
                    placeholder="Add a follow-up comment…"
                    className={inputCls}
                  />
                  <button
                    type="button"
                    disabled={busy || !(replyDrafts[q.id] || '').trim()}
                    onClick={() => handleReply(q.id)}
                    className="px-3 py-2 rounded-xl text-xs font-bold bg-[#00D4FF] text-[#080D18] cursor-pointer disabled:opacity-40 inline-flex items-center gap-1"
                  >
                    <Send className="w-3.5 h-3.5" /> Reply
                  </button>
                </div>
              </article>
            ))
          )}
        </section>
      </div>
    </PortalLayout>
  )
}
