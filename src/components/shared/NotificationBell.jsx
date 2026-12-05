import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, Check, CheckCheck } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth.js'
import {
  markNotificationsRead,
  subscribeToOwnNotifications,
} from '../../services/notificationService.js'

export default function NotificationBell() {
  const navigate = useNavigate()
  const { currentUser } = useAuth()
  const [items, setItems] = useState([])
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const containerRef = useRef(null)

  useEffect(() => {
    if (!currentUser?.uid) return undefined
    return subscribeToOwnNotifications(currentUser.uid, (list) => setItems(list), () => {})
  }, [currentUser?.uid])

  useEffect(() => {
    const onOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onOutside)
    return () => document.removeEventListener('mousedown', onOutside)
  }, [])

  const unreadCount = useMemo(() => items.filter((n) => !n.isRead).length, [items])

  const handleMarkOne = async (n, go = false) => {
    if (!n.isRead) {
      markNotificationsRead({ notificationId: n.id }).catch(() => {})
    }
    if (go && n.link) {
      setOpen(false)
      navigate(n.link)
    }
  }

  const handleMarkAll = async () => {
    if (unreadCount === 0) return
    setBusy(true)
    try {
      await markNotificationsRead({ markAll: true })
    } catch {
      // Ignore transient error
    } finally {
      setBusy(false)
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={`Notifications (${unreadCount} unread)`}
        className="relative p-2 rounded-xl text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-[#172033] border border-gray-200 dark:border-white/10 transition-colors cursor-pointer"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#00D4FF] text-[#080D18] text-[10px] font-black flex items-center justify-center">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white dark:bg-[#111827] border border-gray-200 dark:border-white/10 shadow-2xl z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-200 dark:border-white/10 flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-gray-900 dark:text-[#F8FAFC]">Notifications</p>
              <p className="text-[11px] text-gray-500 dark:text-[#94A3B8]">
                {unreadCount} unread
              </p>
            </div>
            <button
              type="button"
              onClick={handleMarkAll}
              disabled={busy || unreadCount === 0}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-cyan-600 dark:text-[#00D4FF] hover:bg-cyan-500/10 disabled:opacity-40 cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Mark all read</span>
            </button>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-gray-100 dark:divide-white/5">
            {items.length === 0 ? (
              <p className="p-6 text-center text-xs text-gray-500 dark:text-[#94A3B8]">
                No notifications yet.
              </p>
            ) : (
              items.slice(0, 20).map((n) => (
                <div
                  key={n.id}
                  className={`px-4 py-3 flex items-start gap-2.5 transition-colors ${
                    n.isRead
                      ? 'bg-transparent'
                      : 'bg-cyan-50/70 dark:bg-[#172033]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleMarkOne(n, true)}
                    className="flex-1 text-left cursor-pointer min-w-0"
                  >
                    <p className="text-xs font-bold text-gray-900 dark:text-[#F8FAFC] truncate">
                      {n.title}
                    </p>
                    <p className="text-[11px] text-gray-600 dark:text-[#94A3B8] line-clamp-2 mt-0.5">
                      {n.body}
                    </p>
                  </button>
                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={() => handleMarkOne(n, false)}
                      aria-label="Mark notification as read"
                      className="p-1 rounded-lg text-cyan-600 dark:text-[#00D4FF] hover:bg-cyan-500/15 shrink-0 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
