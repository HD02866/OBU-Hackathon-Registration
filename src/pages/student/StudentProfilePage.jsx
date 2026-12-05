import { useEffect, useMemo, useState } from 'react'
import { Camera, CheckCircle2, Lock, Save, User } from 'lucide-react'
import PortalLayout from '../../components/layout/PortalLayout.jsx'
import { ACADEMIC_YEARS, DEPARTMENTS } from '../../config/constants.js'
import { useAuth } from '../../hooks/useAuth.js'
import { subscribeToPublishedGroups } from '../../services/groupService.js'
import { updateOwnStudentProfile, uploadOwnProfilePhoto } from '../../services/userService.js'
import { mapAuthError } from '../../services/authService.js'

function ProfileEditorForm({ uid, profile, onSaved, onError }) {
  const [fullName, setFullName] = useState(profile?.fullName || '')
  const [department, setDepartment] = useState(profile?.department || DEPARTMENTS[0])
  const [academicYear, setAcademicYear] = useState(profile?.academicYear || ACADEMIC_YEARS[0])
  const [bio, setBio] = useState(profile?.bio || '')
  const [skills, setSkills] = useState(Array.isArray(profile?.skills) ? profile.skills.join(', ') : '')
  const [interests, setInterests] = useState(
    Array.isArray(profile?.interests) ? profile.interests.join(', ') : ''
  )
  const [photoUrl, setPhotoUrl] = useState(profile?.profilePhotoUrl || '')
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    onError('')
    try {
      const url = await uploadOwnProfilePhoto(uid, file)
      setPhotoUrl(url)
      await updateOwnStudentProfile({
        fullName,
        department,
        academicYear,
        bio,
        skills,
        interests,
        profilePhotoUrl: url,
      })
      onSaved('Profile photo uploaded and saved.')
    } catch (err) {
      onError(mapAuthError(err))
    } finally {
      setUploading(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    onError('')
    try {
      await updateOwnStudentProfile({
        fullName,
        department,
        academicYear,
        bio,
        skills,
        interests,
        profilePhotoUrl: photoUrl,
      })
      onSaved('Your profile details were updated.')
    } catch (err) {
      onError(mapAuthError(err))
    } finally {
      setSaving(false)
    }
  }

  const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-white/10 bg-white dark:bg-[#172033] text-xs text-gray-900 dark:text-[#F8FAFC] outline-none'

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex flex-wrap items-center gap-4">
        {photoUrl ? (
          <img
            src={photoUrl}
            alt={fullName}
            className="w-16 h-16 rounded-2xl object-cover border border-white/15"
          />
        ) : (
          <div className="w-16 h-16 rounded-2xl bg-[#00D4FF]/15 text-[#00D4FF] flex items-center justify-center">
            <User className="w-7 h-7" />
          </div>
        )}
        <div>
          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#172033] text-[#F8FAFC] border border-white/10 cursor-pointer hover:border-[#00D4FF]/40">
            <Camera className="w-3.5 h-3.5 text-[#00D4FF]" />
            <span>{uploading ? 'Uploading…' : 'Upload Profile Photo'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePhotoUpload}
              disabled={uploading}
              className="hidden"
            />
          </label>
          <p className="text-[11px] text-gray-500 dark:text-[#94A3B8] mt-1">
            JPEG, PNG, or WebP up to 2 MB (secured via Firebase Storage Rules).
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-semibold mb-1">Full Name</label>
          <input
            required
            minLength={2}
            maxLength={100}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className={inputCls}
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold mb-1">Department</label>
          <select value={department} onChange={(e) => setDepartment(e.target.value)} className={inputCls}>
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d} className="bg-white dark:bg-[#111827]">
                {d}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold mb-1">Academic Year</label>
          <select value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} className={inputCls}>
            {ACADEMIC_YEARS.map((y) => (
              <option key={y} value={y} className="bg-white dark:bg-[#111827]">
                {y}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold mb-1">Skills (comma-separated)</label>
          <input
            value={skills}
            onChange={(e) => setSkills(e.target.value)}
            placeholder="React, Python, UI/UX"
            className={inputCls}
          />
        </div>
      </div>

      <div>
        <label className="block text-[11px] font-semibold mb-1">Interests (comma-separated)</label>
        <input
          value={interests}
          onChange={(e) => setInterests(e.target.value)}
          placeholder="Cloud Computing, Open Source, AI"
          className={inputCls}
        />
      </div>

      <div>
        <label className="block text-[11px] font-semibold mb-1">Biography</label>
        <textarea
          rows={3}
          maxLength={300}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="Tell the community about your goals and experience…"
          className={inputCls}
        />
      </div>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-[#00D4FF] text-[#080D18] cursor-pointer disabled:opacity-50"
      >
        <Save className="w-4 h-4" />
        <span>{saving ? 'Saving…' : 'Save Profile'}</span>
      </button>
    </form>
  )
}

export default function StudentProfilePage({ darkMode, setDarkMode }) {
  const { profile, role, accountStatus, currentUser } = useAuth()
  const [publishedGroups, setPublishedGroups] = useState([])
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    return subscribeToPublishedGroups((l) => setPublishedGroups(l), () => {})
  }, [])

  const profileGroupIds = profile?.groupIds
  const myGroup = useMemo(() => {
    const ids = Array.isArray(profileGroupIds) ? profileGroupIds : []
    return publishedGroups.find((g) => ids.includes(g.groupId)) || null
  }, [publishedGroups, profileGroupIds])

  const formKey = `${currentUser?.uid ?? ''}:${profile?.updatedAt?.seconds ?? ''}:${profile?.profilePhotoUrl ?? ''}`

  return (
    <PortalLayout darkMode={darkMode} setDarkMode={setDarkMode} title="My Profile">
      <div className="space-y-6">
        {feedback && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-[#22C55E]/30 text-xs text-emerald-700 dark:text-[#22C55E]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}
        {error && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-500/30 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <section className="p-6 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-gray-900 dark:text-[#F8FAFC]">
              Editable Community Profile
            </h2>
          </div>

          {currentUser && (
            <ProfileEditorForm
              key={formKey}
              uid={currentUser.uid}
              profile={profile}
              onSaved={(msg) => setFeedback(msg)}
              onError={(msg) => setError(msg)}
            />
          )}
        </section>

        <section className="p-6 rounded-2xl bg-white/90 dark:bg-[#111827] border border-gray-200/80 dark:border-white/10 space-y-3">
          <h2 className="text-sm font-bold text-gray-900 dark:text-[#F8FAFC] flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#6366F1]" />
            <span>Protected Account &amp; Group Information</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#172033]">
              <p className="text-gray-500 dark:text-[#94A3B8]">Username</p>
              <p className="font-bold mt-0.5">@{profile?.username}</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#172033]">
              <p className="text-gray-500 dark:text-[#94A3B8]">Student ID</p>
              <p className="font-bold mt-0.5">{profile?.studentId}</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#172033]">
              <p className="text-gray-500 dark:text-[#94A3B8]">Email</p>
              <p className="font-bold mt-0.5 truncate">{profile?.email}</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#172033]">
              <p className="text-gray-500 dark:text-[#94A3B8]">Role &amp; Status</p>
              <p className="font-bold mt-0.5">
                {role} · {accountStatus}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#172033] sm:col-span-2">
              <p className="text-gray-500 dark:text-[#94A3B8]">Assigned Group</p>
              <p className="font-bold mt-0.5">
                {myGroup ? `${myGroup.name} (Leader: ${myGroup.leader?.fullName || 'TBA'})` : 'Not yet assigned'}
              </p>
            </div>
          </div>
        </section>
      </div>
    </PortalLayout>
  )
}
