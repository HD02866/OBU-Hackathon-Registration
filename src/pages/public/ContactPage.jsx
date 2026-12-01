import { Mail, MapPin, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import PublicLayout from '../../components/layout/PublicLayout.jsx'
import { APP_NAME, APP_ORG, ROUTES } from '../../config/constants.js'

export default function ContactPage({ darkMode, setDarkMode }) {
  return (
    <PublicLayout darkMode={darkMode} setDarkMode={setDarkMode}>
      <section className="max-w-4xl mx-auto px-4 sm:px-6 py-14">
        <div className="p-8 rounded-3xl bg-white/85 dark:bg-gray-900/65 backdrop-blur-xl border border-gray-200/80 dark:border-white/10 shadow-sm space-y-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-cyan-600 dark:text-cyan-400">
              Contact &amp; Chapter Info
            </p>
            <h1 className="mt-2 text-3xl font-black text-gray-900 dark:text-white">
              Connect with {APP_NAME}
            </h1>
            <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
              Questions about membership, technical tracks, or collaboration at {APP_ORG}?
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-white/5 border border-gray-200 dark:border-white/10">
              <MapPin className="w-5 h-5 text-cyan-500 mb-3" />
              <h2 className="text-sm font-bold text-gray-900 dark:text-white">Campus</h2>
              <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">
                Department of Computer Science, Oda Bultum University, Chiro, Ethiopia
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-white/5 border border-gray-200 dark:border-white/10">
              <Mail className="w-5 h-5 text-blue-500 mb-3" />
              <h2 className="text-sm font-bold text-gray-900 dark:text-white">Community Desk</h2>
              <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">
                Reach out through your Group Leader or the Department CS student coordinators.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-white/5 border border-gray-200 dark:border-white/10">
              <Users className="w-5 h-5 text-indigo-500 mb-3" />
              <h2 className="text-sm font-bold text-gray-900 dark:text-white">Membership</h2>
              <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">
                New students can{' '}
                <Link to={ROUTES.REGISTER} className="text-cyan-600 dark:text-cyan-400 font-semibold hover:underline">
                  register online
                </Link>{' '}
                for administrator approval.
              </p>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  )
}
