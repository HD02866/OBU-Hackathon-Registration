import { useEffect, useMemo, useState } from 'react'
import { MessageSquare, Plus, Search, Send, Users } from 'lucide-react'
import Modal from '../ui/Modal.jsx'
import { useAuth } from '../../hooks/useAuth.js'
import {
  createOrGetConversation,
  getCommunityDirectory,
  markConversationRead,
  sendChatMessage,
  subscribeToConversationMessages,
  subscribeToUserConversations,
} from '../../services/messagingService.js'
import { mapAuthError } from '../../services/authService.js'

function formatTime(ts) {
  if (!ts?.toDate) return ''
  return ts.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function formatConvDisplayName(conv, uid) {
  if (!conv) return 'Conversation'
  if (conv.type === 'group') return conv.title || 'Group Chat'
  const otherUid = (conv.participantIds || []).find((id) => id !== uid)
  const other = otherUid ? conv.participantDetails?.[otherUid] : null
  return other ? `${other.fullName} (@${other.username})` : conv.title || 'Direct Chat'
}

export default function MessagingWorkspace({ initialConversationId = null }) {
  const { currentUser } = useAuth()
  const uid = currentUser?.uid || ''

  const [conversations, setConversations] = useState([])
  const [selectedConvId, setSelectedConvId] = useState(null)
  const [messages, setMessages] = useState([])
  const [search, setSearch] = useState('')
  const [draftBody, setDraftBody] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  const [newChatOpen, setNewChatOpen] = useState(false)
  const [directory, setDirectory] = useState([])
  const [dirSearch, setDirSearch] = useState('')
  const [loadingDir, setLoadingDir] = useState(false)

  useEffect(() => {
    if (!uid) return undefined
    return subscribeToUserConversations(
      uid,
      (list) => setConversations(list),
      (err) => setError(mapAuthError(err))
    )
  }, [uid])

  const activeConvId = selectedConvId || initialConversationId || conversations[0]?.id || null
  const activeConv = useMemo(
    () => conversations.find((c) => c.id === activeConvId) || null,
    [conversations, activeConvId]
  )

  const activeConvUnread = Number(activeConv?.unreadCounts?.[uid] ?? 0)
  useEffect(() => {
    if (!activeConvId || !uid) return undefined
    const unsub = subscribeToConversationMessages(
      activeConvId,
      uid,
      (list) => setMessages(list),
      (err) => setError(mapAuthError(err))
    )
    if (activeConvUnread > 0) {
      markConversationRead(activeConvId).catch(() => {})
    }
    return () => unsub()
  }, [activeConvId, uid, activeConvUnread])

  const getConvRoleLabel = (conv) => {
    if (conv.type === 'group') return 'Group'
    const otherUid = (conv.participantIds || []).find((id) => id !== uid)
    return otherUid ? conv.participantDetails?.[otherUid]?.role || 'member' : 'direct'
  }

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return conversations
    return conversations.filter((c) => {
      const name = formatConvDisplayName(c, uid).toLowerCase()
      return name.includes(q) || (c.lastMessageText || '').toLowerCase().includes(q)
    })
  }, [conversations, search, uid])

  const openNewChat = async () => {
    setNewChatOpen(true)
    setLoadingDir(true)
    try {
      const list = await getCommunityDirectory()
      setDirectory(list)
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setLoadingDir(false)
    }
  }

  const handleStartDirectChat = async (targetUid) => {
    setError('')
    try {
      const res = await createOrGetConversation({ type: 'direct', targetUid })
      setSelectedConvId(res.conversationId)
      setNewChatOpen(false)
    } catch (err) {
      setError(mapAuthError(err))
    }
  }

  const handleSend = async (e) => {
    e.preventDefault()
    if (!activeConvId || !draftBody.trim()) return
    setSending(true)
    setError('')
    try {
      await sendChatMessage({ conversationId: activeConvId, body: draftBody.trim() })
      setDraftBody('')
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setSending(false)
    }
  }

  const filteredDir = useMemo(() => {
    const q = dirSearch.trim().toLowerCase()
    if (!q) return directory
    return directory.filter(
      (m) =>
        m.fullName.toLowerCase().includes(q) ||
        m.username.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q)
    )
  }, [directory, dirSearch])

  return (
    <div className="space-y-4">
      {error && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/25 border border-red-200 dark:border-red-500/30 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 overflow-hidden min-h-[540px]">
        {/* Conversation Sidebar */}
        <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-gray-200 dark:border-white/10 flex flex-col">
          <div className="p-4 border-b border-gray-200 dark:border-white/10 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-gray-900 dark:text-[#F8FAFC]">
                Conversations
              </h2>
              <button
                type="button"
                onClick={openNewChat}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-[#00D4FF] text-[#080D18] hover:opacity-90 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Chat</span>
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search conversations…"
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-gray-300 dark:border-white/10 bg-white dark:bg-[#172033] text-xs text-gray-900 dark:text-[#F8FAFC] outline-none"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-gray-100 dark:divide-white/5">
            {filteredConversations.length === 0 ? (
              <p className="p-6 text-center text-xs text-gray-500 dark:text-[#94A3B8]">
                No conversations yet. Click New Chat to start messaging.
              </p>
            ) : (
              filteredConversations.map((c) => {
                const unread = Number(c.unreadCounts?.[uid] ?? 0)
                const isSelected = c.id === activeConvId
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedConvId(c.id)}
                    className={`w-full text-left px-4 py-3 flex items-start justify-between gap-2 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-cyan-500/10 dark:bg-[#172033] border-l-2 border-[#00D4FF]'
                        : 'hover:bg-gray-50 dark:hover:bg-white/5'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {c.type === 'group' ? (
                          <Users className="w-3.5 h-3.5 text-[#6366F1] shrink-0" />
                        ) : (
                          <MessageSquare className="w-3.5 h-3.5 text-[#00D4FF] shrink-0" />
                        )}
                        <p className="text-xs font-bold text-gray-900 dark:text-[#F8FAFC] truncate">
                          {formatConvDisplayName(c, uid)}
                        </p>
                      </div>
                      <p className="text-[11px] text-gray-500 dark:text-[#94A3B8] truncate mt-1">
                        {c.lastMessageText || 'No messages yet'}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-[#94A3B8]">
                        {getConvRoleLabel(c)}
                      </span>
                      {unread > 0 && (
                        <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#22C55E] text-[#080D18] text-[10px] font-black flex items-center justify-center">
                          {unread}
                        </span>
                      )}
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </aside>

        {/* Active Message Thread */}
        <section className="lg:col-span-8 flex flex-col">
          {!activeConv ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-xs text-gray-500 dark:text-[#94A3B8]">
              <MessageSquare className="w-8 h-8 mb-2 opacity-40" />
              <p>Select a conversation or start a new message thread.</p>
            </div>
          ) : (
            <>
              <div className="px-5 py-3.5 border-b border-gray-200 dark:border-white/10 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-[#172033]/60">
                <div>
                  <h3 className="text-sm font-bold text-gray-900 dark:text-[#F8FAFC]">
                    {formatConvDisplayName(activeConv, uid)}
                  </h3>
                  <p className="text-[11px] text-gray-500 dark:text-[#94A3B8]">
                    {activeConv.type === 'group'
                      ? `${activeConv.participantIds?.length || 0} active group participants`
                      : 'Private encrypted-in-transit conversation'}
                  </p>
                </div>
              </div>

              <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[380px]">
                {messages.length === 0 ? (
                  <p className="text-center text-xs text-gray-400 py-8">
                    No messages yet. Say hello!
                  </p>
                ) : (
                  messages.map((m) => {
                    const mine = m.senderUid === uid
                    return (
                      <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 text-xs space-y-1 ${
                            mine
                              ? 'bg-gradient-to-r from-[#00D4FF]/20 to-[#6366F1]/25 border border-[#00D4FF]/30 text-gray-900 dark:text-[#F8FAFC]'
                              : 'bg-slate-100 dark:bg-[#172033] border border-gray-200/80 dark:border-white/10 text-gray-900 dark:text-[#F8FAFC]'
                          }`}
                        >
                          {!mine && (
                            <p className="text-[10px] font-bold text-cyan-700 dark:text-[#00D4FF]">
                              {m.senderName} · {m.senderRole}
                            </p>
                          )}
                          <p className="whitespace-pre-wrap leading-relaxed">{m.body}</p>
                          <p className="text-[10px] text-gray-500 dark:text-[#94A3B8] text-right">
                            {formatTime(m.createdAt)} {mine ? '· Sent' : ''}
                          </p>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>

              <form
                onSubmit={handleSend}
                className="p-3.5 border-t border-gray-200 dark:border-white/10 flex items-center gap-2"
              >
                <input
                  type="text"
                  value={draftBody}
                  onChange={(e) => setDraftBody(e.target.value)}
                  maxLength={2000}
                  placeholder="Write a message…"
                  disabled={activeConv.status === 'inactive' || sending}
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-white/10 bg-white dark:bg-[#172033] text-xs text-gray-900 dark:text-[#F8FAFC] outline-none focus:ring-2 focus:ring-[#00D4FF]/30"
                />
                <button
                  type="submit"
                  disabled={sending || !draftBody.trim() || activeConv.status === 'inactive'}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#00D4FF] text-[#080D18] hover:opacity-90 disabled:opacity-40 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{sending ? 'Sending…' : 'Send'}</span>
                </button>
              </form>
            </>
          )}
        </section>
      </div>

      <Modal
        isOpen={newChatOpen}
        onClose={() => setNewChatOpen(false)}
        title="Start New Conversation"
        subtitle="Message an active community student, Group Leader, or Administrator"
      >
        <div className="space-y-3">
          <input
            type="text"
            value={dirSearch}
            onChange={(e) => setDirSearch(e.target.value)}
            placeholder="Filter by name, @username, or role…"
            className="w-full px-3.5 py-2 rounded-xl border border-gray-300 dark:border-white/10 bg-white dark:bg-[#172033] text-xs text-gray-900 dark:text-[#F8FAFC] outline-none"
          />

          <div className="max-h-72 overflow-y-auto divide-y divide-gray-100 dark:divide-white/5">
            {loadingDir ? (
              <p className="py-6 text-center text-xs text-gray-400">Loading directory…</p>
            ) : filteredDir.length === 0 ? (
              <p className="py-6 text-center text-xs text-gray-400">No matching users found.</p>
            ) : (
              filteredDir.map((member) => (
                <button
                  key={member.uid}
                  type="button"
                  onClick={() => handleStartDirectChat(member.uid)}
                  className="w-full py-2.5 px-2 text-left flex items-center justify-between gap-2 hover:bg-gray-50 dark:hover:bg-white/5 rounded-lg cursor-pointer"
                >
                  <div>
                    <p className="text-xs font-bold text-gray-900 dark:text-[#F8FAFC]">
                      {member.fullName}
                    </p>
                    <p className="text-[11px] text-gray-500 dark:text-[#94A3B8]">
                      @{member.username} · {member.department}
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-cyan-500/15 text-cyan-700 dark:text-[#00D4FF]">
                    {member.role}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      </Modal>
    </div>
  )
}
