import { useEffect, useState } from 'react'
import PortalLayout from '../../components/layout/PortalLayout.jsx'
import ProjectsWorkspace from '../../components/shared/ProjectsWorkspace.jsx'
import { useAuth } from '../../hooks/useAuth.js'
import { subscribeToLeaderGroups } from '../../services/groupService.js'

export default function LeaderProjectsPage({ darkMode, setDarkMode }) {
  const { currentUser } = useAuth()
  const [groups, setGroups] = useState([])

  useEffect(() => {
    if (!currentUser?.uid) return undefined
    return subscribeToLeaderGroups(currentUser.uid, (l) => setGroups(l), () => {})
  }, [currentUser?.uid])

  const activeGroupId = groups.find((g) => g.status === 'active')?.id || null

  return (
    <PortalLayout darkMode={darkMode} setDarkMode={setDarkMode} title="Group Projects">
      <ProjectsWorkspace activeGroupId={activeGroupId} />
    </PortalLayout>
  )
}
