import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  Save,
  Shield,
  Star,
  UserCheck,
  Users,
  X,
} from 'lucide-react'
import PortalLayout from '../../components/layout/PortalLayout.jsx'
import { useAuth } from '../../hooks/useAuth.js'
import { updateOwnProfile } from '../../services/userService.js'
import { subscribeToAvailableLeaderProfiles } from '../../services/leaderService.js'
import {
  subscribeToOwnPreference,
  subscribeToPreferenceConfig,
  submitLeaderPreferences,
} from '../../services/preferenceService.js'
import { subscribeToPublishedGroups } from '../../services/groupService.js'
import { mapAuthError } from '../../services/authService.js'

function ProfileEditForm({ uid, initialFullName, initialBio }) {
  const [fullName, setFullName] = useState(initialFullName)
  const [bio, setBio] = useState(initialBio)
  const [saving, setSaving] = useState(false)
  const [savedMsg, setSavedMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    setSavedMsg('')
    setErrorMsg('')
    try {
      await updateOwnProfile(uid, { fullName, bio })
      setSavedMsg('Profile updated securely.')
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to update profile.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-4 max-w-lg">
      {savedMsg && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div>
        <label htmlFor="profile-name" className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
          Full Name
        </label>
        <input
          id="profile-name"
          type="text"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          minLength={2}
          maxLength={100}
          required
          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-white/15 bg-white dark:bg-white/5 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-cyan-500/30"
        />
      </div>

      <div>
        <label htmlFor="profile-bio" className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
          Short Bio
        </label>
        <textarea
          id="profile-bio"
          rows={3}
          maxLength={300}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="Share your technical interests (e.g., Web Dev, AI, Systems)…"
          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-white/15 bg-white dark:bg-white/5 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-cyan-500/30"
        />
      </div>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 cursor-pointer disabled:opacity-60"
      >
        <Save className="w-4 h-4" />
        <span>{saving ? 'Saving…' : 'Save Profile'}</span>
      </button>
    </form>
  )
}

function PreferenceEditor({
  availableLeaders,
  leaderMap,
  canEdit,
  initialRanked,
  initialNotes,
}) {
  const [rankedIds, setRankedIds] = useState(initialRanked)
  const [notes, setNotes] = useState(initialNotes)
  const [saving, setSaving] = useState(false)
  const [savedMsg, setSavedMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  const addChoice = (uid) => {
    if (!canEdit || rankedIds.includes(uid) || rankedIds.length >= 3) return
    setRankedIds((prev) => [...prev, uid])
  }

  const removeChoice = (uid) => {
    if (!canEdit) return
    setRankedIds((prev) => prev.filter((id) => id !== uid))
  }

  const moveChoice = (index, dir) => {
    if (!canEdit) return
    const nextIdx = index + dir
    if (nextIdx < 0 || nextIdx >= rankedIds.length) return
    const copy = [...rankedIds]
    ;[copy[index], copy[nextIdx]] = [copy[nextIdx], copy[index]]
    setRankedIds(copy)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setSavedMsg('')
    setErrorMsg('')
    try {
      await submitLeaderPreferences({ rankedLeaderIds: rankedIds, notes })
      setSavedMsg('Your ranked leader preferences were saved privately.')
    } catch (err) {
      setErrorMsg(mapAuthError(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      {savedMsg && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Selected Ranked List */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
            Your Ranked Choices ({rankedIds.length} / 3)
          </p>

          {rankedIds.length === 0 ? (
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Select up to 3 Group Leaders from the cards below in order of preference.
            </p>
          ) : (
            <div className="space-y-2">
              {rankedIds.map((lid, idx) => {
                const l = leaderMap.get(lid)
                return (
                  <div
                    key={lid}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-white/10"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-6 h-6 rounded-full bg-cyan-500 text-white text-xs font-black flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-gray-900 dark:text-white truncate">
                          {l?.fullName || lid}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                          @{l?.username || 'leader'} · Capacity {l?.capacity ?? '—'}
                        </p>
                      </div>
                    </div>

                    {canEdit && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveChoice(idx, -1)}
                          disabled={idx === 0}
                          className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                          title="Move up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveChoice(idx, 1)}
                          disabled={idx === rankedIds.length - 1}
                          className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                          title="Move down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeChoice(lid)}
                          className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 cursor-pointer"
                          title="Remove"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          <div>
            <label htmlFor="pref-notes" className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Optional Motivation / Notes (visible only to Admins)
            </label>
            <textarea
              id="pref-notes"
              rows={2}
              maxLength={300}
              disabled={!canEdit}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Share what you hope to learn or build…"
              className="w-full px-3.5 py-2 rounded-xl border border-gray-300 dark:border-white/15 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-cyan-500/30 disabled:opacity-60"
            />
          </div>

          {canEdit && (
            <button
              type="submit"
              disabled={saving || rankedIds.length === 0}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-cyan-500 to-blue-600 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving Preferences…' : 'Save Ranked Preferences'}</span>
            </button>
          )}
        </div>
      </form>

      {/* Available Leaders Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {availableLeaders.map((lp) => {
          const rankIdx = rankedIds.indexOf(lp.uid)
          const selected = rankIdx >= 0
          return (
            <div
              key={lp.uid}
              className={`p-5 rounded-2xl border transition-all space-y-3 ${
                selected
                  ? 'border-cyan-500/50 bg-cyan-500/5'
                  : 'border-gray-200/80 dark:border-white/10 bg-white/70 dark:bg-white/5'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  {lp.photoUrl ? (
                    <img
                      src={lp.photoUrl}
                      alt={lp.fullName}
                      className="w-11 h-11 rounded-xl object-cover border border-gray-200 dark:border-white/15"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white">
                      <Shield className="w-5 h-5" />
                    </div>
                  )}
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                      {lp.fullName}
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      @{lp.username} · Capacity {lp.capacity}
                    </p>
                  </div>
                </div>

                {selected ? (
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-cyan-500 text-white">
                    Choice #{rankIdx + 1}
                  </span>
                ) : (
                  canEdit && (
                    <button
                      type="button"
                      disabled={rankedIds.length >= 3}
                      onClick={() => addChoice(lp.uid)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-cyan-700 dark:text-cyan-300 bg-cyan-500/15 hover:bg-cyan-500/25 cursor-pointer disabled:opacity-40"
                    >
                      <Star className="w-3.5 h-3.5" />
                      <span>Select</span>
                    </button>
                  )
                )}
              </div>

              <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                {lp.introduction}
              </p>

              {lp.groupDescription && (
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  <strong>Group Focus:</strong> {lp.groupDescription}
                </p>
              )}

              {lp.skills?.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {lp.skills.map((skill) => (
                    <span
                      key={skill}
                      className="px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-700 dark:text-blue-300 text-[11px] font-semibold"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default function StudentFoundationPage({ darkMode, setDarkMode }) {
  const { profile, role, accountStatus, currentUser } = useAuth()
  const [availableLeaders, setAvailableLeaders] = useState([])
  const [prefConfig, setPrefConfig] = useState(null)
  const [ownPref, setOwnPref] = useState(null)
  const [publishedGroups, setPublishedGroups] = useState([])
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    if (!currentUser?.uid) return undefined
    const u1 = subscribeToAvailableLeaderProfiles((l) => setAvailableLeaders(l), () => {})
    const u2 = subscribeToPreferenceConfig((c) => setPrefConfig(c), () => {})
    const u3 = subscribeToOwnPreference(currentUser.uid, (p) => setOwnPref(p), () => {})
    const u4 = subscribeToPublishedGroups((g) => setPublishedGroups(g), () => {})
    return () => {
      u1()
      u2()
      u3()
      u4()
    }
  }, [currentUser?.uid])

  const leaderMap = useMemo(
    () => new Map(availableLeaders.map((lp) => [lp.uid, lp])),
    [availableLeaders]
  )

  const profileGroupIds = profile?.groupIds
  const myAssignedGroups = useMemo(() => {
    const groupIds = Array.isArray(profileGroupIds) ? profileGroupIds : []
    return publishedGroups.filter((g) => groupIds.includes(g.groupId))
  }, [publishedGroups, profileGroupIds])

  const deadlineDate = prefConfig?.deadline?.toDate ? prefConfig.deadline.toDate() : null
  const isPastDeadline = Boolean(deadlineDate && nowMs > deadlineDate.getTime())
  const isAssignmentsPublished = Boolean(prefConfig?.assignmentsPublished)
  const canEditPrefs = Boolean(prefConfig?.isOpen && !isPastDeadline && !isAssignmentsPublished)

  const formKey = `${currentUser?.uid ?? ''}:${profile?.updatedAt?.seconds ?? ''}:${profile?.fullName ?? ''}:${profile?.bio ?? ''}`
  const prefKey = `${ownPref?.updatedAt?.seconds ?? 'new'}:${(ownPref?.rankedLeaderIds || []).join(',')}`

  return (
    <PortalLayout darkMode={darkMode} setDarkMode={setDarkMode} title="Student Portal">
      <div className="space-y-6">
        <div className="p-7 rounded-2xl bg-white/85 dark:bg-gray-900/65 border border-gray-200/80 dark:border-white/10 space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 text-xs font-bold uppercase tracking-wider">
            <UserCheck className="w-3.5 h-3.5" />
            <span>Active Student Member</span>
          </div>
          <h1 className="text-2xl font-black text-gray-900 dark:text-white">
            Welcome, {profile?.fullName}
          </h1>
          <p className="text-sm text-gray-600 dark:text-gray-300">
            @{profile?.username} · {profile?.studentId} · {profile?.department} ({profile?.academicYear})
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Verified Role: <strong>{role}</strong> · Status: <strong>{accountStatus}</strong>
          </p>
        </div>

        {/* Assigned Community Group (once published) */}
        {myAssignedGroups.length > 0 && (
          <section className="p-6 rounded-2xl bg-gradient-to-br from-cyan-500/10 to-blue-500/10 border border-cyan-500/25 space-y-3">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
              <h2 className="text-base font-bold text-gray-900 dark:text-white">
                Your Assigned Group
              </h2>
            </div>
            {myAssignedGroups.map((g) => (
              <div key={g.groupId} className="text-sm space-y-1">
                <p className="font-bold text-gray-900 dark:text-white">
                  {g.name} <span className="text-xs font-semibold text-cyan-600 dark:text-cyan-400">({g.track})</span>
                </p>
                <p className="text-xs text-gray-600 dark:text-gray-300">
                  Leader: <strong>{g.leader?.fullName || 'TBA'}</strong> · Members: {g.memberCount} / {g.capacity}
                </p>
              </div>
            ))}
          </section>
        )}

        {/* Leader Preference System */}
        <section className="p-6 rounded-2xl bg-white/85 dark:bg-gray-900/65 border border-gray-200/80 dark:border-white/10 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-gray-900 dark:text-white">
                Group Leader Preference Selection
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Choose up to 3 ranked Group Leaders. Your preferences remain private to Admins.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-slate-100 dark:bg-white/10 text-gray-700 dark:text-gray-200">
              <Clock className="w-3.5 h-3.5 text-cyan-500" />
              <span>
                {isAssignmentsPublished
                  ? 'Locked (Assignments Published)'
                  : !prefConfig?.isOpen
                    ? 'Window Closed'
                    : isPastDeadline
                      ? 'Deadline Passed'
                      : deadlineDate
                        ? `Open until ${deadlineDate.toLocaleString()}`
                        : 'Open'}
              </span>
            </div>
          </div>

          {availableLeaders.length === 0 ? (
            <p className="text-xs text-gray-500 dark:text-gray-400 py-4">
              No Group Leaders have been published for preference selection yet.
            </p>
          ) : (
            <PreferenceEditor
              key={prefKey}
              availableLeaders={availableLeaders}
              leaderMap={leaderMap}
              canEdit={canEditPrefs}
              initialRanked={ownPref?.rankedLeaderIds || []}
              initialNotes={ownPref?.notes || ''}
            />
          )}
        </section>

        {/* Self Profile Edit */}
        <div className="p-6 rounded-2xl bg-white/85 dark:bg-gray-900/65 border border-gray-200/80 dark:border-white/10">
          <h2 className="text-base font-bold text-gray-900 dark:text-white mb-1">
            My Community Profile
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
            Protected fields (role, status, Student ID, department, groups) are locked by Firestore Security Rules.
          </p>

          {currentUser && (
            <ProfileEditForm
              key={formKey}
              uid={currentUser.uid}
              initialFullName={profile?.fullName ?? ''}
              initialBio={profile?.bio ?? ''}
            />
          )}
        </div>
      </div>
    </PortalLayout>
  )
}
