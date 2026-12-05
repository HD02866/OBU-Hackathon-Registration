import { useEffect, useMemo, useState } from 'react'
import { AlertCircle, RefreshCw } from 'lucide-react'
import PortalLayout from '../../components/layout/PortalLayout.jsx'
import UpdatesFeed from '../../components/shared/UpdatesFeed.jsx'
import { useAuth } from '../../hooks/useAuth.js'
import {
  subscribeToCommunityAnnouncements,
  subscribeToGroupAnnouncements,
} from '../../services/announcementService.js'
import { mapAuthError } from '../../services/authService.js'

export default function StudentUpdatesPage({ darkMode, setDarkMode }) {
  const { profile } = useAuth()
  const [communityUpdates, setCommunityUpdates] = useState([])
  const [groupUpdates, setGroupUpdates] = useState([])
  const [loadingCommunity, setLoadingCommunity] = useState(true)
  const [loadingGroup, setLoadingGroup] = useState(true)
  const [error, setError] = useState('')
  const [retryTick, setRetryTick] = useState(0)

  const groupIds = profile?.groupIds
  useEffect(() => {
    const u1 = subscribeToCommunityAnnouncements(
      (l) => {
        setCommunityUpdates(l)
        setLoadingCommunity(false)
      },
      (err) => {
        setError(mapAuthError(err))
        setLoadingCommunity(false)
      }
    )
    const u2 = subscribeToGroupAnnouncements(
      groupIds,
      (l) => {
        setGroupUpdates(l)
        setLoadingGroup(false)
      },
      (err) => {
        setError(mapAuthError(err))
        setLoadingGroup(false)
      }
    )
    return () => {
      u1()
      u2()
    }
  }, [groupIds, retryTick])

  const handleRetry = () => {
    setError('')
    setLoadingCommunity(true)
    setLoadingGroup(true)
    setRetryTick((t) => t + 1)
  }

  const merged = useMemo(() => {
    const map = new Map()
    for (const a of [...communityUpdates, ...groupUpdates]) {
      map.set(a.id, a)
    }
    return [...map.values()]
  }, [communityUpdates, groupUpdates])

  const loading = loadingCommunity || loadingGroup

  return (
    <PortalLayout darkMode={darkMode} setDarkMode={setDarkMode} title="Community Updates">
      <div className="space-y-4">
        <div className="p-5 rounded-2xl bg-white/85 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10">
          <h2 className="text-base font-bold text-gray-900 dark:text-[#F8FAFC]">
            Community &amp; Group Announcements
          </h2>
          <p className="text-xs text-gray-500 dark:text-[#94A3B8] mt-1">
            Official updates for all OBU Tech Builders members and your assigned group.
          </p>
        </div>

        {error && (
          <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-500/30 text-xs text-red-700 dark:text-red-300">
            <span className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </span>
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold bg-red-500/15 hover:bg-red-500/25 cursor-pointer shrink-0"
            >
              <RefreshCw className="w-3 h-3" /> Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="p-8 text-center rounded-2xl bg-white/85 dark:bg-[#111827] border border-gray-200 dark:border-white/10 text-xs text-gray-500 dark:text-[#94A3B8]">
            Loading community and group updates…
          </div>
        ) : (
          <UpdatesFeed announcements={merged} />
        )}
      </div>
    </PortalLayout>
  )
}
