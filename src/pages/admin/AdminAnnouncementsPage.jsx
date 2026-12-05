import { useEffect, useState } from 'react'
import { Archive, Megaphone, Pencil, Pin, Plus, Send, Trash2 } from 'lucide-react'
import AdminLayout from '../../components/layout/AdminLayout.jsx'
import Modal from '../../components/ui/Modal.jsx'
import { ANNOUNCEMENT_CATEGORIES } from '../../config/constants.js'
import {
  manageAnnouncement,
  subscribeToAdminAnnouncements,
} from '../../services/announcementService.js'
import { subscribeToAdminGroups } from '../../services/groupService.js'
import { mapAuthError } from '../../services/authService.js'

const EMPTY_FORM = {
  title: '',
  body: '',
  category: ANNOUNCEMENT_CATEGORIES[0],
  scope: 'community',
  targetGroupIds: [],
  isPinned: false,
  publishImmediately: true,
}

export default function AdminAnnouncementsPage({ darkMode, setDarkMode }) {
  const [announcements, setAnnouncements] = useState([])
  const [groups, setGroups] = useState([])
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [retryTick, setRetryTick] = useState(0)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const u1 = subscribeToAdminAnnouncements(
      (l) => {
        setAnnouncements(l)
        setError('')
        setLoading(false)
      },
      (e) => {
        setError(mapAuthError(e))
        setLoading(false)
      },
    )
    const u2 = subscribeToAdminGroups(
      (l) => setGroups(l),
      (e) => setError((prev) => prev || mapAuthError(e)),
    )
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

  const activeGroups = groups.filter((g) => g.status === 'active')

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setModalOpen(true)
  }

  const openEdit = (a) => {
    setEditing(a)
    setForm({
      title: a.title || '',
      body: a.body || '',
      category: a.category || ANNOUNCEMENT_CATEGORIES[0],
      scope: a.scope || 'community',
      targetGroupIds: Array.isArray(a.targetGroupIds) ? a.targetGroupIds : [],
      isPinned: Boolean(a.isPinned),
      publishImmediately: false,
    })
    setModalOpen(true)
  }

  const toggleGroupTarget = (gid) => {
    setForm((prev) => ({
      ...prev,
      targetGroupIds: prev.targetGroupIds.includes(gid)
        ? prev.targetGroupIds.filter((id) => id !== gid)
        : [...prev.targetGroupIds, gid],
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    setFeedback('')
    try {
      await manageAnnouncement({
        action: editing ? 'update' : 'create',
        announcementId: editing?.id,
        ...form,
      })
      setFeedback(editing ? 'Announcement updated.' : 'Announcement saved.')
      setModalOpen(false)
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  const handleAction = async (action, announcementId) => {
    setBusy(true)
    setError('')
    setFeedback('')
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
    <AdminLayout
      darkMode={darkMode}
      setDarkMode={setDarkMode}
      title="Community Updates"
      subtitle="Create, target, pin, publish, archive, and delete announcements"
    >
      <div className="space-y-5">
        {feedback && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-[#22C55E]/30 text-xs text-emerald-700 dark:text-[#22C55E]">
            {feedback}
          </div>
        )}
        {error && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-500/30 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2">
            <span>{error}</span>
            <button
              type="button"
              onClick={handleRetry}
              className="px-2.5 py-1 rounded-lg bg-red-100 dark:bg-red-500/20 font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        <div className="flex items-center justify-between">
          <p className="text-xs text-gray-500 dark:text-[#94A3B8]">
            Total announcements: <strong>{announcements.length}</strong>
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#00D4FF] text-[#080D18] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Announcement</span>
          </button>
        </div>

        <div className="space-y-3">
          {loading ? (
            <div className="rounded-2xl bg-white dark:bg-[#111927] border border-gray-200 dark:border-white/10 p-6 text-center text-xs text-gray-500 dark:text-[#94A3B8]">
              Loading announcements…
            </div>
          ) : announcements.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#111927] border border-gray-200 dark:border-white/10 p-6 text-center text-xs text-gray-500 dark:text-[#94A3B8]">
              No announcements created yet.
            </div>
          ) : announcements.map((a) => (
            <article
              key={a.id}
              className="p-5 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  {a.isPinned && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#00D4FF]/15 text-[#00D4FF]">
                      <Pin className="w-3 h-3" /> Pinned
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#6366F1]/15 text-indigo-400">
                    {a.category}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gray-100 dark:bg-[#172033]">
                    {a.scope === 'community'
                      ? 'Entire Community'
                      : `${a.targetGroupIds?.length || 0} Selected Group(s)`}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-500/15 text-[#22C55E]">
                    {a.status}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(a)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-gray-100 dark:bg-[#172033] cursor-pointer inline-flex items-center gap-1"
                  >
                    <Pencil className="w-3 h-3" /> Edit
                  </button>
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

              <h3 className="text-sm font-bold text-gray-900 dark:text-[#F8FAFC] flex items-center gap-1.5">
                <Megaphone className="w-4 h-4 text-[#00D4FF]" />
                <span>{a.title}</span>
              </h3>
              <p className="text-xs text-gray-600 dark:text-[#94A3B8] whitespace-pre-wrap">{a.body}</p>
            </article>
          ))}
        </div>
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Announcement' : 'Create Announcement'}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            required
            minLength={3}
            maxLength={140}
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="Announcement title"
            className={inputCls}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              className={inputCls}
            >
              {ANNOUNCEMENT_CATEGORIES.map((c) => (
                <option key={c} value={c} className="bg-white dark:bg-[#111827]">
                  {c}
                </option>
              ))}
            </select>
            <select
              value={form.scope}
              onChange={(e) => setForm((f) => ({ ...f, scope: e.target.value }))}
              className={inputCls}
            >
              <option value="community" className="bg-white dark:bg-[#111827]">
                Entire Community
              </option>
              <option value="groups" className="bg-white dark:bg-[#111827]">
                Selected Groups
              </option>
            </select>
          </div>

          {form.scope === 'groups' && (
            <div className="p-3 rounded-xl border border-gray-200 dark:border-white/10 space-y-1.5 max-h-36 overflow-y-auto">
              <p className="text-[11px] font-semibold">Select Target Active Groups:</p>
              {activeGroups.map((g) => (
                <label key={g.id} className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.targetGroupIds.includes(g.id)}
                    onChange={() => toggleGroupTarget(g.id)}
                  />
                  <span>{g.name}</span>
                </label>
              ))}
            </div>
          )}

          <textarea
            required
            minLength={10}
            maxLength={3000}
            rows={4}
            value={form.body}
            onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
            placeholder="Write the announcement details…"
            className={inputCls}
          />

          <div className="flex flex-wrap gap-4 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isPinned}
                onChange={(e) => setForm((f) => ({ ...f, isPinned: e.target.checked }))}
              />
              <span>Pin to top</span>
            </label>
            {!editing && (
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.publishImmediately}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, publishImmediately: e.target.checked }))
                  }
                />
                <span>Publish immediately &amp; notify</span>
              </label>
            )}
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-xl text-xs font-bold bg-[#00D4FF] text-[#080D18] cursor-pointer"
          >
            {busy ? 'Saving…' : editing ? 'Save Changes' : 'Create Announcement'}
          </button>
        </form>
      </Modal>
    </AdminLayout>
  )
}
