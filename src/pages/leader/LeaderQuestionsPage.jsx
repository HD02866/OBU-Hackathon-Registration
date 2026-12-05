import { useEffect, useState } from 'react'
import { AlertCircle, RefreshCw, Send } from 'lucide-react'
import PortalLayout from '../../components/layout/PortalLayout.jsx'
import { useAuth } from '../../hooks/useAuth.js'
import { replyQuestion, subscribeToLeaderQuestions } from '../../services/questionService.js'
import { mapAuthError } from '../../services/authService.js'

export default function LeaderQuestionsPage({ darkMode, setDarkMode }) {
  const { currentUser } = useAuth()
  const [questions, setQuestions] = useState([])
  const [loading, setLoading] = useState(true)
  const [retryTick, setRetryTick] = useState(0)
  const [drafts, setDrafts] = useState({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!currentUser?.uid) return undefined
    return subscribeToLeaderQuestions(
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

  const handleReply = async (questionId) => {
    const body = (drafts[questionId] || '').trim()
    if (!body) return
    setBusy(true)
    setError('')
    try {
      await replyQuestion({ questionId, body })
      setDrafts((prev) => ({ ...prev, [questionId]: '' }))
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <PortalLayout darkMode={darkMode} setDarkMode={setDarkMode} title="Assigned Questions">
      <div className="space-y-4">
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
        <p className="text-xs text-gray-500 dark:text-[#94A3B8]">
          Showing only student requests explicitly assigned to you by an administrator.
        </p>

        {loading ? (
          <div className="p-8 text-center rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200 dark:border-white/10 text-xs text-gray-500 dark:text-[#94A3B8]">
            Loading assigned questions…
          </div>
        ) : questions.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200 dark:border-white/10 text-xs text-gray-500 dark:text-[#94A3B8]">
            No questions or suggestions are assigned to you right now.
          </div>
        ) : (
          questions.map((q) => (
            <article
              key={q.id}
              className="p-5 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-gray-900 dark:text-[#F8FAFC]">{q.title}</h2>
                  <p className="text-[11px] text-gray-500 dark:text-[#94A3B8]">
                    From {q.authorName} (@{q.authorUsername}) · {q.category}
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#00D4FF]/15 text-cyan-700 dark:text-[#00D4FF]">
                  {q.status}
                </span>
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
                  value={drafts[q.id] || ''}
                  onChange={(e) => setDrafts((p) => ({ ...p, [q.id]: e.target.value }))}
                  placeholder="Write a reply…"
                  className="flex-1 px-3 py-2 rounded-xl border border-gray-300 dark:border-white/10 bg-white dark:bg-[#172033] text-xs"
                />
                <button
                  type="button"
                  disabled={busy || !(drafts[q.id] || '').trim()}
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
    </PortalLayout>
  )
}
