import AdminLayout from '../../components/layout/AdminLayout.jsx'
import MessagingWorkspace from '../../components/shared/MessagingWorkspace.jsx'

export default function AdminMessagesPage({ darkMode, setDarkMode }) {
  return (
    <AdminLayout
      darkMode={darkMode}
      setDarkMode={setDarkMode}
      title="Admin Messages"
      subtitle="Direct communication with students and Group Leaders"
    >
      <MessagingWorkspace />
    </AdminLayout>
  )
}
