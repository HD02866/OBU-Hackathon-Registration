import { useEffect, useState } from 'react'
import { AlertCircle, Archive, Megaphone, Plus, RefreshCw, Send, Trash2 } from 'lucide-react'
import PortalLayout from '../../components/layout/PortalLayout.jsx'
import { ANNOUNCEMENT_CATEGORIES } from '../../config/constants.js'
import { useAuth } from '../../hooks/useAuth.js'
import {
  manageAnnouncement,
  subscribeToLeaderOwnAnnouncements,
} from '../../services/announcementService.js'
import { subscribeToLeaderGroups } from '../../services/groupService.js'
import { mapAuthError } from '../../services/authService.js'

const LEADER_ALLOWED_CATEGORIES = ANNOUNCEMENT_CATEGORIES.filter(
  (c) => c === 'Group Announcement' || c === 'Group Information' || c === 'Important Notice' || c === 'Events'
)

export default function LeaderUpdatesPage({ darkMode, setDarkMode }) {
  const { currentUser, profile } = useAuth()
  const [groups, setGroups] = useState([])
  const [announcements, setAnnouncements] = useState([])
  const [loading, setLoading] = useState(true)
  const [retryTick, setRetryTick] = useState(0)
  const [form, setForm] = useState({
    title: '',
    body: '',
    category: LEADER_ALLOWED_CATEGORIES[0],
    publishImmediately: true,
  })
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  const managedIds = profile?.managedGroupIds
  useEffect(() => {
    if (!currentUser?.uid) return undefined
    const u1 = subscribeToLeaderGroups(
      currentUser.uid,
      (l) => {
        setGroups(l)
        setLoading(false)
      },
      (err) => {
        setError(mapAuthError(err))
        setLoading(false)
      }
    )
    const u2 = subscribeToLeaderOwnAnnouncements(
      currentUser.uid,
      managedIds,
      (l) => {
        setAnnouncements(l)
        setLoading(false)
      },
      (err) => {
        setError(mapAuthError(err))
        setLoading(false)
      }
    )
    return () => {
      u1()
      u2()
    }
  }, [currentUser?.uid, managedIds, retryTick])

  const handleRetry = () => {
    setError('')
    setLoading(true)
    setRetryTick((t) => t + 1)
  }

  const activeGroup = groups.find((g) => g.status === 'active') || null

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!activeGroup) return
    setBusy(true)
    setError('')
    setFeedback('')
    try {
      await manageAnnouncement({
        action: 'create',
        title: form.title,
        body: form.body,
        category: form.category,
        scope: 'groups',
        targetGroupIds: [activeGroup.id],
        isPinned: false,
        publishImmediately: form.publishImmediately,
      })
      setFeedback(`Saved group announcement for "${activeGroup.name}".`)
      setForm({
        title: '',
        body: '',
        category: LEADER_ALLOWED_CATEGORIES[0],
        publishImmediately: true,
      })
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  const handleAction = async (action, announcementId) => {
    setBusy(true)
    setError('')
    try {
      await manageAnnouncement({ action, announcementId })
      setFeedback(`Announcement ${action}d.`)
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-white/10 bg-white dark:bg-[#172033] text-xs text-gray-900 dark:text-[#F8FAFC] outline-none'

  return (
    <PortalLayout darkMode={darkMode} setDarkMode={setDarkMode} title="Group Updates">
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

        {loading ? (
          <div className="p-6 text-center rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200 dark:border-white/10 text-xs text-gray-500 dark:text-[#94A3B8]">
            Loading group workspace…
          </div>
        ) : !activeGroup ? (
          <div className="p-6 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200 dark:border-white/10 text-xs text-gray-500 dark:text-[#94A3B8]">
            You need an active assigned group before creating group announcements.
          </div>
        ) : (
          <section className="p-6 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 space-y-4">
            <div>
              <h2 className="text-sm font-bold text-gray-900 dark:text-[#F8FAFC] flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#00D4FF]" />
                <span>Post Announcement to {activeGroup.name}</span>
              </h2>
              <p className="text-[11px] text-gray-500 dark:text-[#94A3B8]">
                Scoped strictly to your assigned group (global community announcements require Admin).
              </p>
            </div>
            <form onSubmit={handleCreate} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  minLength={3}
                  maxLength={140}
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Announcement title"
                  className={inputCls}
                />
                <select
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                  className={inputCls}
                >
                  {LEADER_ALLOWED_CATEGORIES.map((c) => (
                    <option key={c} value={c} className="bg-white dark:bg-[#111827]">
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                required
                minLength={10}
                maxLength={3000}
                rows={3}
                value={form.body}
                onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
                placeholder="Write group update details…"
                className={inputCls}
              />
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={form.publishImmediately}
                  onChange={(e) => setForm((f) => ({ ...f, publishImmediately: e.target.checked }))}
                />
                <span>Publish immediately &amp; notify group members</span>
              </label>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#00D4FF] text-[#080D18] cursor-pointer"
              >
                <Megaphone className="w-3.5 h-3.5" />
                <span>{form.publishImmediately ? 'Publish Update' : 'Save Draft'}</span>
              </button>
            </form>
          </section>
        )}

        <section className="space-y-3">
          <h2 className="text-sm font-bold text-gray-900 dark:text-[#F8FAFC]">
            Your Group Announcements ({announcements.length})
          </h2>
          {loading ? (
            <div className="p-6 text-center rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200 dark:border-white/10 text-xs text-gray-500 dark:text-[#94A3B8]">
              Loading group announcements…
            </div>
          ) : announcements.length === 0 ? (
            <div className="p-6 text-center rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200 dark:border-white/10 text-xs text-gray-500 dark:text-[#94A3B8]">
              No group announcements posted yet.
            </div>
          ) : (
            announcements.map((a) => (
            <div
              key={a.id}
              className="p-4 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-gray-900 dark:text-[#F8FAFC]">{a.title}</p>
                  <p className="text-[11px] text-gray-500 dark:text-[#94A3B8]">
                    {a.category} · Status: <strong>{a.status}</strong>
                  </p>
                </div>
                <div className="flex gap-1.5">
                  {a.status !== 'published' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleAction('publish', a.id)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#22C55E]/15 text-[#22C55E] cursor-pointer inline-flex items-center gap-1"
                    >
                      <Send className="w-3 h-3" /> Publish
                    </button>
                  )}
                  {a.status !== 'archived' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleAction('archive', a.id)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-amber-500/15 text-amber-400 cursor-pointer inline-flex items-center gap-1"
                    >
                      <Archive className="w-3 h-3" /> Archive
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleAction('delete', a.id)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-red-500/15 text-red-400 cursor-pointer inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" /> Delete
                  </button>
                </div>
              </div>
              <p className="text-xs text-gray-600 dark:text-[#94A3B8]">{a.body}</p>
            </div>
            ))
          )}
        </section>
      </div>
    </PortalLayout>
  )
}
