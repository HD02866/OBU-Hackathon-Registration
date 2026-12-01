import { useState } from 'react'
import { AlertCircle, CheckCircle2, Save, UserCheck } from 'lucide-react'
import PortalLayout from '../../components/layout/PortalLayout.jsx'
import { useAuth } from '../../hooks/useAuth.js'
import { updateOwnProfile } from '../../services/userService.js'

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

export default function StudentFoundationPage({ darkMode, setDarkMode }) {
  const { profile, role, accountStatus, currentUser } = useAuth()
  const formKey = `${currentUser?.uid ?? ''}:${profile?.updatedAt?.seconds ?? ''}:${profile?.fullName ?? ''}:${profile?.bio ?? ''}`

  return (
    <PortalLayout darkMode={darkMode} setDarkMode={setDarkMode} title="Student Portal (Phase 1)">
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

        <div className="p-5 rounded-2xl bg-slate-100/80 dark:bg-white/5 border border-gray-200 dark:border-white/10 text-xs text-gray-600 dark:text-gray-400">
          <strong>Upcoming Community Modules:</strong> Technical Groups, Announcements, Group Chat,
          Direct Messages, Projects &amp; Tasks, Questions &amp; Suggestions, and Contribution Tracking.
        </div>
      </div>
    </PortalLayout>
  )
}
