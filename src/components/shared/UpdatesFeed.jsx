import { useMemo, useState } from 'react'
import { Megaphone, Pin } from 'lucide-react'
import { ANNOUNCEMENT_CATEGORIES } from '../../config/constants.js'

function formatDate(ts) {
  if (!ts?.toDate) return 'Recent'
  return ts.toDate().toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' })
}

export default function UpdatesFeed({ announcements = [], emptyText = 'No announcements published yet.' }) {
  const [category, setCategory] = useState('all')
  const [selected, setSelected] = useState(null)

  const sorted = useMemo(() => {
    const filtered = announcements.filter((a) => category === 'all' || a.category === category)
    return [...filtered].sort((a, b) => {
      if (Boolean(a.isPinned) !== Boolean(b.isPinned)) return a.isPinned ? -1 : 1
      return (b.publishedAt?.seconds ?? 0) - (a.publishedAt?.seconds ?? 0)
    })
  }, [announcements, category])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setCategory('all')}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
            category === 'all'
              ? 'bg-[#00D4FF] text-[#080D18]'
              : 'bg-white dark:bg-[#111827] border border-gray-200 dark:border-white/10 text-gray-600 dark:text-[#94A3B8]'
          }`}
        >
          All Categories
        </button>
        {ANNOUNCEMENT_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
              category === cat
                ? 'bg-[#00D4FF] text-[#080D18]'
                : 'bg-white dark:bg-[#111827] border border-gray-200 dark:border-white/10 text-gray-600 dark:text-[#94A3B8]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {sorted.length === 0 ? (
        <div className="p-8 text-center rounded-2xl bg-white/85 dark:bg-[#111827] border border-gray-200 dark:border-white/10 text-xs text-gray-500 dark:text-[#94A3B8]">
          {emptyText}
        </div>
      ) : (
        <div className="space-y-3">
          {sorted.map((a) => {
            const expanded = selected === a.id
            return (
              <article
                key={a.id}
                className={`p-5 rounded-2xl bg-white/90 dark:bg-[#111827] border transition-colors ${
                  a.isPinned
                    ? 'border-[#00D4FF]/45 shadow-md shadow-cyan-500/10'
                    : 'border-gray-200/80 dark:border-white/10'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    {a.isPinned && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#00D4FF]/15 text-cyan-700 dark:text-[#00D4FF]">
                        <Pin className="w-3 h-3" /> Pinned
                      </span>
                    )}
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#6366F1]/15 text-indigo-700 dark:text-indigo-300">
                      {a.category}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gray-100 dark:bg-[#172033] text-gray-600 dark:text-[#94A3B8]">
                      {a.scope === 'community' ? 'Community-wide' : 'Group Update'}
                    </span>
                  </div>
                  <span className="text-[11px] text-gray-500 dark:text-[#94A3B8]">
                    {formatDate(a.publishedAt || a.createdAt)}
                  </span>
                </div>

                <h3 className="text-sm font-bold text-gray-900 dark:text-[#F8FAFC] mt-2 flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-[#00D4FF] shrink-0" />
                  <span>{a.title}</span>
                </h3>

                <p
                  className={`text-xs text-gray-600 dark:text-[#94A3B8] mt-1.5 leading-relaxed whitespace-pre-wrap ${
                    expanded ? '' : 'line-clamp-3'
                  }`}
                >
                  {a.body}
                </p>

                <div className="mt-3 flex items-center justify-between text-[11px] text-gray-500 dark:text-[#94A3B8]">
                  <span>
                    Posted by <strong className="text-gray-700 dark:text-[#F8FAFC]">{a.authorName}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelected(expanded ? null : a.id)}
                    className="font-semibold text-cyan-600 dark:text-[#00D4FF] hover:underline cursor-pointer"
                  >
                    {expanded ? 'Show less' : 'Read full details'}
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
