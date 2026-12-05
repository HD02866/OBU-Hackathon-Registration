import { useEffect, useMemo, useState } from 'react'
import PortalLayout from '../../components/layout/PortalLayout.jsx'
import ProjectsWorkspace from '../../components/shared/ProjectsWorkspace.jsx'
import { useAuth } from '../../hooks/useAuth.js'
import { subscribeToPublishedGroups } from '../../services/groupService.js'

export default function StudentProjectsPage({ darkMode, setDarkMode }) {
  const { profile } = useAuth()
  const [publishedGroups, setPublishedGroups] = useState([])

  useEffect(() => {
    return subscribeToPublishedGroups((l) => setPublishedGroups(l), () => {})
  }, [])

  const profileGroupIds = profile?.groupIds
  const activeGroupId = useMemo(() => {
    const ids = Array.isArray(profileGroupIds) ? profileGroupIds : []
    return publishedGroups.find((g) => ids.includes(g.groupId))?.groupId || null
  }, [publishedGroups, profileGroupIds])

  return (
    <PortalLayout darkMode={darkMode} setDarkMode={setDarkMode} title="Projects">
      <ProjectsWorkspace activeGroupId={activeGroupId} />
    </PortalLayout>
  )
}
