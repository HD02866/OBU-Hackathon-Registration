import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Code2, Users, Rocket, ShieldCheck, Sparkles } from 'lucide-react'
import PublicLayout from '../../components/layout/PublicLayout.jsx'
import { APP_MISSION, APP_NAME, APP_ORG, ROUTES } from '../../config/constants.js'

const pillars = [
  {
    icon: Code2,
    title: 'Learn & Build Together',
    desc: 'Peer study circles, coding workshops, and hands-on engineering projects led by Computer Science students.',
  },
  {
    icon: Users,
    title: 'Structured Mentorship Groups',
    desc: 'Collaborate inside technical groups guided by Group Leaders with clear goals and accountability.',
  },
  {
    icon: Rocket,
    title: 'Real-World Innovation',
    desc: 'Turn campus ideas into open-source tools, hackathon solutions, and production software portfolios.',
  },
  {
    icon: ShieldCheck,
    title: 'Verified Community Access',
    desc: 'Role-protected collaboration space for Students, Group Leaders, and Administrators at OBU.',
  },
]

export default function HomePage({ darkMode, setDarkMode }) {
  return (
    <PublicLayout darkMode={darkMode} setDarkMode={setDarkMode}>
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-16 pb-20">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="max-w-3xl mx-auto text-center"
        >
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/25 text-cyan-700 dark:text-cyan-300 text-xs font-bold uppercase tracking-widest mb-6">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{APP_ORG}</span>
          </div>

          <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-gray-900 dark:text-white leading-tight">
            {APP_NAME}
          </h1>

          <p className="mt-4 text-lg sm:text-xl font-bold bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-500 bg-clip-text text-transparent">
            {APP_MISSION}
          </p>

          <p className="mt-5 text-base text-gray-600 dark:text-gray-300 leading-relaxed max-w-2xl mx-auto">
            A collaborative Computer Science community at Oda Bultum University where students
            learn together, build real-world projects, share knowledge, solve problems, and grow
            their technical careers.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <Link
              to={ROUTES.REGISTER}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 shadow-lg shadow-cyan-500/25 transition-all"
            >
              <span>Apply to Join</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to={ROUTES.LOGIN}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-bold text-gray-800 dark:text-gray-100 bg-white/80 dark:bg-white/10 border border-gray-200 dark:border-white/15 hover:bg-white dark:hover:bg-white/15 transition-all"
            >
              Member Sign In
            </Link>
          </div>
        </motion.div>

        <div className="mt-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {pillars.map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="p-6 rounded-2xl bg-white/80 dark:bg-gray-900/60 backdrop-blur-xl border border-gray-200/80 dark:border-white/10 shadow-sm"
            >
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white mb-4 shadow-md shadow-cyan-500/20">
                <Icon className="w-5 h-5" />
              </div>
              <h2 className="text-base font-bold text-gray-900 dark:text-white">{title}</h2>
              <p className="mt-2 text-sm text-gray-600 dark:text-gray-400 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>
    </PublicLayout>
  )
}
