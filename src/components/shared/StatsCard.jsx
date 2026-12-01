import { motion } from 'framer-motion'

const colorMap = {
  cyan: {
    gradient: 'from-cyan-500 to-sky-500',
    glow: 'shadow-cyan-500/20',
    ring: 'ring-cyan-500/15',
  },
  blue: {
    gradient: 'from-blue-500 to-indigo-500',
    glow: 'shadow-blue-500/20',
    ring: 'ring-blue-500/15',
  },
  emerald: {
    gradient: 'from-emerald-500 to-teal-500',
    glow: 'shadow-emerald-500/20',
    ring: 'ring-emerald-500/15',
  },
  amber: {
    gradient: 'from-amber-500 to-orange-500',
    glow: 'shadow-amber-500/20',
    ring: 'ring-amber-500/15',
  },
}

export default function StatsCard({ icon: Icon, label, value, color = 'cyan', delay = 0 }) {
  const c = colorMap[color] || colorMap.cyan
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay, ease: [0.22, 1, 0.36, 1] }}
      className={`
        relative flex items-center gap-4 p-5 rounded-2xl
        bg-white/80 dark:bg-gray-900/50
        backdrop-blur-xl
        border border-gray-200/80 dark:border-white/10
        shadow-lg ${c.glow}
        ring-1 ${c.ring}
        overflow-hidden
      `}
    >
      <div className={`flex-shrink-0 p-3 rounded-xl shadow-md ${c.glow} bg-gradient-to-br ${c.gradient}`}>
        <Icon className="w-5 h-5 text-white" />
      </div>
      <div>
        <p className="text-2xl font-extrabold text-gray-900 dark:text-white leading-none tracking-tight">
          {value}
        </p>
        <p className="text-xs text-gray-600 dark:text-gray-400 mt-1.5 font-medium">{label}</p>
      </div>
    </motion.div>
  )
}
