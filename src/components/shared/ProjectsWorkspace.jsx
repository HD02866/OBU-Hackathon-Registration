import { useEffect, useState } from 'react'
import { CheckCircle2, FolderKanban, Plus, UserPlus } from 'lucide-react'
import Modal from '../ui/Modal.jsx'
import { GROUP_TRACKS } from '../../config/constants.js'
import { useAuth } from '../../hooks/useAuth.js'
import {
  manageProject,
  subscribeToGroupProjects,
  subscribeToInvitedProjects,
  subscribeToMemberProjects,
} from '../../services/projectService.js'
import { getCommunityDirectory } from '../../services/messagingService.js'
import { mapAuthError } from '../../services/authService.js'

export default function ProjectsWorkspace({ activeGroupId = null }) {
  const { currentUser, profile, role, isAdmin, isLeader } = useAuth()
  const uid = currentUser?.uid || ''
  const isAdminCaller = Boolean(isAdmin || role === 'admin')
  const isLeaderCaller = Boolean(isLeader || role === 'leader')
  const managedGroupIds = Array.isArray(profile?.managedGroupIds) ? profile.managedGroupIds : []

  const [memberProjects, setMemberProjects] = useState([])
  const [groupProjects, setGroupProjects] = useState([])
  const [invitedProjects, setInvitedProjects] = useState([])
  const [directory, setDirectory] = useState([])

  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState({ title: '', description: '', track: GROUP_TRACKS[0] })
  const [inviteModal, setInviteModal] = useState(null)
  const [inviteUid, setInviteUid] = useState('')
  const [taskModal, setTaskModal] = useState(null)
  const [taskForm, setTaskForm] = useState({ title: '', assigneeUid: '', dueDate: '' })
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!uid) return undefined
    const u1 = subscribeToMemberProjects(uid, (l) => setMemberProjects(l), () => {})
    const u2 = subscribeToInvitedProjects(uid, (l) => setInvitedProjects(l), () => {})
    const u3 = activeGroupId
      ? subscribeToGroupProjects(activeGroupId, (l) => setGroupProjects(l), () => {})
      : () => {}
    return () => {
      u1()
      u2()
      u3()
    }
  }, [uid, activeGroupId])

  const projectsMap = new Map()
  for (const p of [...memberProjects, ...groupProjects]) {
    projectsMap.set(p.id, p)
  }
  const allProjects = [...projectsMap.values()]

  const handleCreate = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    setFeedback('')
    try {
      await manageProject({ action: 'create', ...form, groupId: activeGroupId || null })
      setFeedback(`Project "${form.title}" created.`)
      setForm({ title: '', description: '', track: GROUP_TRACKS[0] })
      setCreateOpen(false)
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  const handleRespondInvite = async (projectId, accept) => {
    setBusy(true)
    setError('')
    try {
      await manageProject({ action: 'respond_invite', projectId, accept })
      setFeedback(accept ? 'Joined project team.' : 'Declined project invitation.')
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  const openInviteModal = async (project) => {
    setInviteModal(project)
    setInviteUid('')
    try {
      const members = await getCommunityDirectory()
      setDirectory(members)
    } catch {
      // ignore
    }
  }

  const handleSendInvite = async (e) => {
    e.preventDefault()
    if (!inviteModal || !inviteUid) return
    setBusy(true)
    setError('')
    try {
      await manageProject({ action: 'invite', projectId: inviteModal.id, targetUid: inviteUid })
      setFeedback('Invitation sent.')
      setInviteModal(null)
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  const handleAddTask = async (e) => {
    e.preventDefault()
    if (!taskModal) return
    setBusy(true)
    setError('')
    try {
      await manageProject({ action: 'add_task', projectId: taskModal.id, ...taskForm })
      setFeedback('Task added and assignee notified.')
      setTaskModal(null)
      setTaskForm({ title: '', assigneeUid: '', dueDate: '' })
    } catch (err) {
      setError(mapAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  const handleToggleTask = async (projectId, task) => {
    const nextStatus = task.status === 'done' ? 'in_progress' : 'done'
    try {
      await manageProject({ action: 'update_task', projectId, taskId: task.id, status: nextStatus })
    } catch (err) {
      setError(mapAuthError(err))
    }
  }

  const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-white/10 bg-white dark:bg-[#172033] text-xs text-gray-900 dark:text-[#F8FAFC] outline-none'

  return (
    <div className="space-y-5">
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

      {invitedProjects.length > 0 && (
        <section className="p-4 rounded-2xl bg-indigo-500/10 border border-[#6366F1]/30 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
            Pending Project Invitations
          </h2>
          {invitedProjects.map((p) => (
            <div
              key={p.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-white/80 dark:bg-[#111827] border border-white/10"
            >
              <div>
                <p className="text-xs font-bold text-gray-900 dark:text-[#F8FAFC]">{p.title}</p>
                <p className="text-[11px] text-gray-500 dark:text-[#94A3B8]">
                  Led by {p.ownerName} · {p.track}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleRespondInvite(p.id, true)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#22C55E] text-[#080D18] cursor-pointer"
                >
                  Accept
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleRespondInvite(p.id, false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-gray-200 dark:bg-white/10 cursor-pointer"
                >
                  Decline
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-gray-500 dark:text-[#94A3B8]">
          Active projects: <strong>{allProjects.length}</strong>
        </p>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#00D4FF] text-[#080D18] cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Project</span>
        </button>
      </div>

      {allProjects.length === 0 ? (
        <div className="p-8 text-center rounded-2xl bg-white/85 dark:bg-[#111827] border border-gray-200 dark:border-white/10 text-xs text-gray-500 dark:text-[#94A3B8]">
          No active projects yet. Start a community or group project to collaborate and track tasks.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {allProjects.map((p) => {
            const isMember = (p.memberUids || []).includes(uid)
            const isOwner = Boolean(uid && p.ownerUid === uid)
            const isAuthorizedGroupLeader = Boolean(
              isLeaderCaller && p.groupId && managedGroupIds.includes(p.groupId)
            )
            const canInvite = isAdminCaller || isOwner || isAuthorizedGroupLeader
            const canAddTask = isMember || isAdminCaller
            const tasks = Array.isArray(p.tasks) ? p.tasks : []
            return (
              <article
                key={p.id}
                className="p-5 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 dark:text-[#F8FAFC] flex items-center gap-2">
                      <FolderKanban className="w-4 h-4 text-[#00D4FF]" />
                      <span>{p.title}</span>
                    </h3>
                    <p className="text-[11px] text-[#6366F1] font-semibold mt-0.5">
                      {p.track} · {p.memberUids?.length || 1} member(s)
                    </p>
                  </div>
                  {(canInvite || canAddTask) && (
                    <div className="flex gap-1.5">
                      {canInvite && (
                        <button
                          type="button"
                          onClick={() => openInviteModal(p)}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-gray-100 dark:bg-[#172033] text-gray-700 dark:text-[#F8FAFC] cursor-pointer inline-flex items-center gap-1"
                        >
                          <UserPlus className="w-3 h-3" /> Invite
                        </button>
                      )}
                      {canAddTask && (
                        <button
                          type="button"
                          onClick={() => {
                            setTaskModal(p)
                            setTaskForm({ title: '', assigneeUid: uid, dueDate: '' })
                          }}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#00D4FF]/15 text-cyan-700 dark:text-[#00D4FF] cursor-pointer"
                        >
                          + Task
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <p className="text-xs text-gray-600 dark:text-[#94A3B8]">{p.description}</p>

                <div className="space-y-1.5 pt-2 border-t border-gray-200 dark:border-white/10">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#94A3B8]">
                    Tasks ({tasks.filter((t) => t.status === 'done').length}/{tasks.length} Done)
                  </p>
                  {tasks.length === 0 ? (
                    <p className="text-[11px] text-gray-400">No tasks added yet.</p>
                  ) : (
                    tasks.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 dark:bg-[#172033] text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => isMember && handleToggleTask(p.id, t)}
                          className="flex items-center gap-2 text-left cursor-pointer min-w-0 flex-1"
                        >
                          <CheckCircle2
                            className={`w-4 h-4 shrink-0 ${
                              t.status === 'done' ? 'text-[#22C55E]' : 'text-gray-400'
                            }`}
                          />
                          <span
                            className={`truncate ${
                              t.status === 'done'
                                ? 'line-through text-gray-400'
                                : 'text-gray-900 dark:text-[#F8FAFC]'
                            }`}
                          >
                            {t.title}
                          </span>
                        </button>
                        <span className="text-[10px] text-gray-500 dark:text-[#94A3B8] shrink-0">
                          {t.assigneeName}
                          {t.dueDate ? ` · ${t.dueDate}` : ''}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Create Project">
        <form onSubmit={handleCreate} className="space-y-3">
          <input
            required
            minLength={3}
            maxLength={120}
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="Project title"
            className={inputCls}
          />
          <select
            value={form.track}
            onChange={(e) => setForm((f) => ({ ...f, track: e.target.value }))}
            className={inputCls}
          >
            {GROUP_TRACKS.map((t) => (
              <option key={t} value={t} className="bg-white dark:bg-[#111827]">
                {t}
              </option>
            ))}
          </select>
          <textarea
            required
            minLength={10}
            maxLength={1500}
            rows={4}
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            placeholder="Describe goals and deliverables…"
            className={inputCls}
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-xl text-xs font-bold bg-[#00D4FF] text-[#080D18] cursor-pointer"
          >
            {busy ? 'Creating…' : 'Create Project'}
          </button>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(inviteModal)}
        onClose={() => setInviteModal(null)}
        title={`Invite to ${inviteModal?.title || 'Project'}`}
      >
        <form onSubmit={handleSendInvite} className="space-y-3">
          <select
            required
            value={inviteUid}
            onChange={(e) => setInviteUid(e.target.value)}
            className={inputCls}
          >
            <option value="">Select active community member…</option>
            {directory
              .filter((m) => !(inviteModal?.memberUids || []).includes(m.uid))
              .map((m) => (
                <option key={m.uid} value={m.uid} className="bg-white dark:bg-[#111827]">
                  {m.fullName} (@{m.username}) · {m.role}
                </option>
              ))}
          </select>
          <button
            type="submit"
            disabled={busy || !inviteUid}
            className="w-full py-2.5 rounded-xl text-xs font-bold bg-[#00D4FF] text-[#080D18] cursor-pointer"
          >
            Send Project Invitation
          </button>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(taskModal)}
        onClose={() => setTaskModal(null)}
        title={`Add Task to ${taskModal?.title || 'Project'}`}
      >
        <form onSubmit={handleAddTask} className="space-y-3">
          <input
            required
            minLength={2}
            maxLength={140}
            value={taskForm.title}
            onChange={(e) => setTaskForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="Task title"
            className={inputCls}
          />
          <select
            required
            value={taskForm.assigneeUid}
            onChange={(e) => setTaskForm((f) => ({ ...f, assigneeUid: e.target.value }))}
            className={inputCls}
          >
            {(taskModal?.memberUids || []).map((mUid) => (
              <option key={mUid} value={mUid} className="bg-white dark:bg-[#111827]">
                {taskModal?.memberDetails?.[mUid]?.fullName || mUid}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={taskForm.dueDate}
            onChange={(e) => setTaskForm((f) => ({ ...f, dueDate: e.target.value }))}
            className={inputCls}
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-xl text-xs font-bold bg-[#00D4FF] text-[#080D18] cursor-pointer"
          >
            Assign Task
          </button>
        </form>
      </Modal>
    </div>
  )
}
