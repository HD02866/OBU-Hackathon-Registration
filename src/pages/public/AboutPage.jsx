import PublicLayout from '../../components/layout/PublicLayout.jsx'
import { APP_MISSION, APP_NAME, APP_ORG } from '../../config/constants.js'

export default function AboutPage({ darkMode, setDarkMode }) {
  return (
    <PublicLayout darkMode={darkMode} setDarkMode={setDarkMode}>
      <section className="max-w-4xl mx-auto px-4 sm:px-6 py-14 space-y-8">
        <div className="p-8 rounded-3xl bg-white/85 dark:bg-gray-900/65 backdrop-blur-xl border border-gray-200/80 dark:border-white/10 shadow-sm space-y-4">
          <p className="text-xs font-bold uppercase tracking-widest text-cyan-600 dark:text-cyan-400">
            About {APP_NAME}
          </p>
          <h1 className="text-3xl font-black text-gray-900 dark:text-white">
            Building Software &amp; Community at Oda Bultum University
          </h1>
          <p className="text-sm font-semibold text-blue-600 dark:text-blue-400">{APP_ORG}</p>
          <p className="text-base text-gray-600 dark:text-gray-300 leading-relaxed">
            {APP_NAME} is the Computer Science student collaboration hub at Oda Bultum
            University. Guided by our mission — <strong>{APP_MISSION}</strong> — we connect
            students across academic years to learn core engineering skills, ship practical
            team projects, mentor peers, and contribute to campus innovation.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              role: 'Student Members',
              desc: 'Join technical groups, participate in projects and activities, ask questions, and build a verifiable portfolio.',
            },
            {
              role: 'Group Leaders',
              desc: 'Coordinate assigned technical groups, mentor members, track project tasks, and verify group contributions.',
            },
            {
              role: 'Administrators',
              desc: 'Approve registrations, manage community governance, oversee groups and events, and ensure platform security.',
            },
          ].map((item) => (
            <div
              key={item.role}
              className="p-6 rounded-2xl bg-white/80 dark:bg-gray-900/60 border border-gray-200/80 dark:border-white/10"
            >
              <h2 className="text-base font-bold text-gray-900 dark:text-white">{item.role}</h2>
              <p className="mt-2 text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>
    </PublicLayout>
  )
}
