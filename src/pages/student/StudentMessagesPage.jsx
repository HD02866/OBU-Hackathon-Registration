import PortalLayout from '../../components/layout/PortalLayout.jsx'
import MessagingWorkspace from '../../components/shared/MessagingWorkspace.jsx'

export default function StudentMessagesPage({ darkMode, setDarkMode }) {
  return (
    <PortalLayout darkMode={darkMode} setDarkMode={setDarkMode} title="Messages">
      <MessagingWorkspace />
    </PortalLayout>
  )
}
