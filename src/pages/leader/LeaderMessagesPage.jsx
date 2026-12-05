import PortalLayout from '../../components/layout/PortalLayout.jsx'
import MessagingWorkspace from '../../components/shared/MessagingWorkspace.jsx'

export default function LeaderMessagesPage({ darkMode, setDarkMode }) {
  return (
    <PortalLayout darkMode={darkMode} setDarkMode={setDarkMode} title="Leader Messages">
      <MessagingWorkspace />
    </PortalLayout>
  )
}
