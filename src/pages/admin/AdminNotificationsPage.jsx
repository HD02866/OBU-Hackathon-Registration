import { useEffect, useState } from 'react'
import { Activity, Bell, Send } from 'lucide-react'
import AdminLayout from '../../components/layout/AdminLayout.jsx'
import { subscribeToAdminGroups } from '../../services/groupService.js'
import { subscribeToAdminActivities } from '../../services/activityService.js'
import { sendNotificationBroadcast } from '../../services/notificationService.js'
import { mapAuthError } from '../../services/authService.js'

export default function AdminNotificationsPage({ darkMode, setDarkMode }) {
  const [groups, setGroups] = useState([])
  const [activities, setActivities] = useState([])
  const [form, setForm] = useState({
    title: '',
    body: '',
    targetGroupId: '',
    link: '/student/updates',
  })
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const u1 = subscribeToAdminGroups((l) => setGroups(l), () => {})
    const u2 = subscribeToAdminActivities((l) => setActivities(l), () => {})
    return () => {
      u1()
      u2()
    }
  }, [])

  const activeGroups = groups.filter((g) => g.status === 'active')

  const handleSend = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    setFeedback('')
    try {
      const res = await sendNotificationBroadcast({
        ...form,
        targetGroupId: form.targetGroupId || null,
      })
      setFeedback(`Sent notification to ${res.sentCount} active member(s).`)
      setForm({ title: '', body: '', targetGroupId: '', link: '/student/updates' })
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
      title="Notifications & Activity"
      subtitle="Send targeted in-app notifications and monitor community activity"
    >
      <div className="space-y-6">
        {feedback && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-[#22C55E]/30 text-xs text-emerald-700 dark:text-[#22C55E]">
            {feedback}
          </div>
        )}
        {error && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-500/30 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <section className="p-6 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 space-y-4">
          <h2 className="text-sm font-bold text-gray-900 dark:text-[#F8FAFC] flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#00D4FF]" />
            <span>Send In-App Notification Broadcast</span>
          </h2>
          <form onSubmit={handleSend} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                minLength={3}
                maxLength={120}
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Notification title"
                className={inputCls}
              />
              <select
                value={form.targetGroupId}
                onChange={(e) => setForm((f) => ({ ...f, targetGroupId: e.target.value }))}
                className={inputCls}
              >
                <option value="" className="bg-white dark:bg-[#111827]">
                  All Active Members
                </option>
                {activeGroups.map((g) => (
                  <option key={g.id} value={g.id} className="bg-white dark:bg-[#111827]">
                    Group: {g.name}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              required
              minLength={5}
              maxLength={600}
              rows={3}
              value={form.body}
              onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
              placeholder="Write notification message…"
              className={inputCls}
            />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#00D4FF] text-[#080D18] cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{busy ? 'Sending…' : 'Send Notification'}</span>
            </button>
          </form>
        </section>

        <section className="p-6 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 space-y-3">
          <h2 className="text-sm font-bold text-gray-900 dark:text-[#F8FAFC] flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#22C55E]" />
            <span>Community Activity Feed</span>
          </h2>
          {activities.length === 0 ? (
            <p className="text-xs text-gray-500 dark:text-[#94A3B8]">No activity recorded yet.</p>
          ) : (
            <ul className="divide-y divide-gray-100 dark:divide-white/5">
              {activities.map((a) => (
                <li key={a.id} className="py-2.5 text-xs text-gray-600 dark:text-[#94A3B8]">
                  <strong className="text-gray-900 dark:text-[#F8FAFC]">{a.actorName}</strong> ·{' '}
                  <span>{a.summary}</span>{' '}
                  <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-gray-100 dark:bg-[#172033]">
                    {a.scope}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AdminLayout>
  )
}
