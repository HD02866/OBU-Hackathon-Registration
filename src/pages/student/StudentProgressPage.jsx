import { useEffect, useMemo, useState } from 'react'
import { CheckCircle2, FolderKanban, HelpCircle, ShieldCheck, Users } from 'lucide-react'
import PortalLayout from '../../components/layout/PortalLayout.jsx'
import StatsCard from '../../components/shared/StatsCard.jsx'
import { useAuth } from '../../hooks/useAuth.js'
import { subscribeToMemberProjects } from '../../services/projectService.js'
import { subscribeToStudentQuestions } from '../../services/questionService.js'
import { subscribeToOwnPreference } from '../../services/preferenceService.js'

export default function StudentProgressPage({ darkMode, setDarkMode }) {
  const { profile, currentUser, accountStatus } = useAuth()
  const [projects, setProjects] = useState([])
  const [questions, setQuestions] = useState([])
  const [ownPref, setOwnPref] = useState(null)

  useEffect(() => {
    if (!currentUser?.uid) return undefined
    const u1 = subscribeToMemberProjects(currentUser.uid, (l) => setProjects(l), () => {})
    const u2 = subscribeToStudentQuestions(currentUser.uid, (l) => setQuestions(l), () => {})
    const u3 = subscribeToOwnPreference(currentUser.uid, (p) => setOwnPref(p), () => {})
    return () => {
      u1()
      u2()
      u3()
    }
  }, [currentUser?.uid])

  const taskStats = useMemo(() => {
    let total = 0
    let done = 0
    for (const p of projects) {
      for (const t of p.tasks || []) {
        if (t.assigneeUid === currentUser?.uid) {
          total += 1
          if (t.status === 'done') done += 1
        }
      }
    }
    return { total, done }
  }, [projects, currentUser?.uid])

  const milestones = [
    { label: 'Active Member Account Verified', completed: accountStatus === 'active' },
    { label: 'Profile Skills & Bio Completed', completed: Boolean(profile?.bio && (profile?.skills || []).length > 0) },
    { label: 'Submitted Leader Preferences', completed: Boolean((ownPref?.rankedLeaderIds || []).length > 0) },
    { label: 'Assigned to a Community Group', completed: (profile?.groupIds || []).length > 0 },
    { label: 'Participating in a Project', completed: projects.length > 0 },
  ]

  return (
    <PortalLayout darkMode={darkMode} setDarkMode={setDarkMode} title="My Progress">
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatsCard icon={Users} label="Assigned Groups" value={(profile?.groupIds || []).length} color="cyan" />
          <StatsCard icon={FolderKanban} label="Active Projects" value={projects.length} color="blue" />
          <StatsCard
            icon={CheckCircle2}
            label="My Tasks Done"
            value={`${taskStats.done}/${taskStats.total}`}
            color="emerald"
          />
          <StatsCard icon={HelpCircle} label="Questions Submitted" value={questions.length} color="amber" />
        </div>

        <section className="p-6 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 space-y-3">
          <h2 className="text-sm font-bold text-gray-900 dark:text-[#F8FAFC] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#22C55E]" />
            <span>Community Participation Milestones</span>
          </h2>
          <div className="space-y-2">
            {milestones.map((m) => (
              <div
                key={m.label}
                className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-[#172033] text-xs"
              >
                <span className="font-semibold text-gray-800 dark:text-[#F8FAFC]">{m.label}</span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    m.completed
                      ? 'bg-[#22C55E]/15 text-emerald-700 dark:text-[#22C55E]'
                      : 'bg-gray-200 dark:bg-white/10 text-gray-500 dark:text-[#94A3B8]'
                  }`}
                >
                  {m.completed ? 'Completed' : 'Pending'}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </PortalLayout>
  )
}
