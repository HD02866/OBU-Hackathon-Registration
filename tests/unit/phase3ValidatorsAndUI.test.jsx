import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import {
  isTrustedProfilePhotoUrl,
  validateAnnouncementInput,
  validateBroadcastNotificationInput,
  validateMessageInput,
  validateProjectInput,
  validateQuestionInput,
  validateStudentOwnProfileUpdate,
} from '../../functions/validators.js'
import ProjectsWorkspace from '../../src/components/shared/ProjectsWorkspace.jsx'
import StudentProfilePage from '../../src/pages/student/StudentProfilePage.jsx'
import { AuthContext } from '../../src/contexts/authContextValue.js'
import { ACCOUNT_STATUS, ROLES } from '../../src/config/constants.js'

afterEach(() => {
  cleanup()
})

vi.mock('../../src/services/groupService.js', () => ({
  subscribeToPublishedGroups: (cb) => {
    cb([
      {
        groupId: 'grp1',
        name: 'Cloud Builders',
        leader: { fullName: 'Leader Alpha' },
      },
    ])
    return vi.fn()
  },
}))

vi.mock('../../src/services/notificationService.js', () => ({
  subscribeToOwnNotifications: (_uid, cb) => {
    cb([])
    return vi.fn()
  },
  markNotificationsRead: vi.fn(),
}))

vi.mock('../../src/services/messagingService.js', () => ({
  subscribeToUserConversations: (_uid, cb) => {
    cb([])
    return vi.fn()
  },
  getCommunityDirectory: vi.fn(async () => []),
}))

const mockMemberProjects = vi.hoisted(() => ({ items: [] }))
const mockGroupProjects = vi.hoisted(() => ({ items: [] }))

vi.mock('../../src/services/projectService.js', () => ({
  subscribeToMemberProjects: (_uid, cb) => {
    cb(mockMemberProjects.items)
    return vi.fn()
  },
  subscribeToGroupProjects: (_groupId, cb) => {
    cb(mockGroupProjects.items)
    return vi.fn()
  },
  subscribeToInvitedProjects: (_uid, cb) => {
    cb([])
    return vi.fn()
  },
  manageProject: vi.fn(),
}))

describe('Phase 3 Validators', () => {
  it('validates announcements, questions, messages, projects, broadcasts, and student profiles', () => {
    expect(
      validateAnnouncementInput({
        title: 'Hackathon Kickoff',
        body: 'Welcome to the Phase 3 community kickoff session.',
        category: 'General Announcement',
        scope: 'community',
      }).isValid
    ).toBe(true)

    expect(
      validateAnnouncementInput({
        title: 'Group Only Missing Target',
        body: 'Should fail without targetGroupIds.',
        category: 'Group Announcement',
        scope: 'groups',
        targetGroupIds: [],
      }).isValid
    ).toBe(false)

    expect(
      validateQuestionInput({
        title: 'How do teams coordinate?',
        category: 'Group & Community',
        description: 'Where do we find our assigned teammates and chat?',
      }).isValid
    ).toBe(true)

    expect(validateMessageInput({ conversationId: 'conv1', body: 'Hello!' }).isValid).toBe(true)
    expect(validateMessageInput({ conversationId: '', body: '' }).isValid).toBe(false)

    expect(
      validateProjectInput({
        title: 'OBU Portal Helper',
        description: 'Building a student peer-study calendar tool.',
        track: 'Web & Cloud Engineering',
      }).isValid
    ).toBe(true)

    expect(
      validateBroadcastNotificationInput({
        title: 'Maintenance Notice',
        body: 'Planned brief maintenance tonight at 10 PM.',
      }).isValid
    ).toBe(true)

    const profOk = validateStudentOwnProfileUpdate(
      {
        fullName: 'Bona Tadesse',
        department: 'Computer Science',
        academicYear: '3rd Year',
        bio: 'Open source contributor',
        skills: 'React, Firebase, React',
        interests: 'Cloud, AI',
        profilePhotoUrl:
          'https://firebasestorage.googleapis.com/v0/b/obu-hackathon-competition.firebasestorage.app/o/users%2Fs1%2Fprofile%2Favatar.png?alt=media&token=test',
      },
      { expectedUid: 's1', allowEmulatorStorageUrl: false }
    )
    expect(profOk.isValid).toBe(true)
    expect(profOk.normalized.skills).toEqual(['React', 'Firebase'])
    expect(
      validateStudentOwnProfileUpdate(
        {
          fullName: 'Bona',
          department: 'Computer Science',
          academicYear: '3rd Year',
          profilePhotoUrl: 'javascript:alert(1)',
        },
        { expectedUid: 's1', allowEmulatorStorageUrl: false }
      ).isValid
    ).toBe(false)

    // R-07: Strict HTTPS Firebase Storage URLs in production & emulator URL scoping
    const emuUrl =
      'http://127.0.0.1:9199/v0/b/obu-hackathon-competition.firebasestorage.app/o/users%2Fs1%2Fprofile%2Fprobe_avatar.png?alt=media&token=5a7c954c'
    expect(isTrustedProfilePhotoUrl(emuUrl, { expectedUid: 's1', allowEmulatorStorageUrl: false })).toBe(false)
    expect(isTrustedProfilePhotoUrl(emuUrl, { expectedUid: 's1', allowEmulatorStorageUrl: true })).toBe(true)
    expect(isTrustedProfilePhotoUrl(emuUrl, { expectedUid: 'other', allowEmulatorStorageUrl: true })).toBe(false)
    expect(
      isTrustedProfilePhotoUrl('https://evil.com/avatar.png', {
        expectedUid: 's1',
        allowEmulatorStorageUrl: true,
      })
    ).toBe(false)
    expect(
      isTrustedProfilePhotoUrl(
        'https://firebasestorage.googleapis.com/v0/b/other-bucket.appspot.com/o/users%2Fs1%2Fprofile%2Favatar.png',
        { expectedUid: 's1', allowEmulatorStorageUrl: false }
      )
    ).toBe(false)
    expect(
      isTrustedProfilePhotoUrl(
        'https://firebasestorage.googleapis.com/v0/b/obu-hackathon-competition.firebasestorage.app/o/users%2Fs2%2Fprofile%2Favatar.png',
        { expectedUid: 's1', allowEmulatorStorageUrl: false }
      )
    ).toBe(false)
  })
})

describe('StudentProfilePage protected field isolation', () => {
  it('displays editable profile form while locking sensitive role, status, username, and Student ID', () => {
    render(
      <AuthContext.Provider
        value={{
          currentUser: { uid: 's1', email: 'bona@obu.edu.et' },
          profile: {
            uid: 's1',
            fullName: 'Bona Tadesse',
            username: 'bona_dev',
            studentId: 'OBU/2023/CS/001',
            email: 'bona@obu.edu.et',
            department: 'Computer Science',
            academicYear: '3rd Year',
            bio: 'Student builder',
            skills: ['React'],
            interests: ['Cloud'],
            groupIds: ['grp1'],
            role: ROLES.STUDENT,
          },
          role: ROLES.STUDENT,
          accountStatus: ACCOUNT_STATUS.ACTIVE,
          isAdmin: false,
          isLeader: false,
          isStudent: true,
          isActive: true,
          isLoading: false,
        }}
      >
        <MemoryRouter>
          <StudentProfilePage darkMode={true} setDarkMode={vi.fn()} />
        </MemoryRouter>
      </AuthContext.Provider>
    )

    expect(screen.getByText('Editable Community Profile')).toBeInTheDocument()
    expect(screen.getByText('Protected Account & Group Information')).toBeInTheDocument()
    expect(screen.getByText('OBU/2023/CS/001')).toBeInTheDocument()
    expect(screen.getByText(/Cloud Builders/)).toBeInTheDocument()
  })
})

describe('ProjectsWorkspace R-06 Invite and Task button visibility', () => {
  it('shows Invite (but not + Task) to an assigned Group Leader on a student-owned managed-group project, and hides Invite from other groups and non-owner students', () => {
    mockMemberProjects.items = []
    mockGroupProjects.items = [
      {
        id: 'proj_g1',
        title: 'OBU Study Planner',
        track: 'Web & Cloud Engineering',
        description: 'Student project in Group 1',
        groupId: 'grp1',
        ownerUid: 's1',
        memberUids: ['s1'],
        tasks: [],
      },
      {
        id: 'proj_g2',
        title: 'AI Campus Triage',
        track: 'AI & Data Science',
        description: 'Other group project',
        groupId: 'grp2',
        ownerUid: 's2',
        memberUids: ['s2'],
        tasks: [],
      },
    ]

    // Assigned leader of grp1 sees Invite on grp1 project ONLY, and NOT + Task
    render(
      <AuthContext.Provider
        value={{
          currentUser: { uid: 'l1' },
          profile: { uid: 'l1', role: ROLES.LEADER, managedGroupIds: ['grp1'] },
          role: ROLES.LEADER,
          accountStatus: ACCOUNT_STATUS.ACTIVE,
          isAdmin: false,
          isLeader: true,
          isStudent: false,
          isActive: true,
          isLoading: false,
        }}
      >
        <ProjectsWorkspace activeGroupId="grp1" />
      </AuthContext.Provider>
    )

    expect(screen.getAllByRole('button', { name: /Invite/i })).toHaveLength(1)
    expect(screen.queryByRole('button', { name: /\+ Task/i })).not.toBeInTheDocument()
    cleanup()

    // Non-owner student member (s2 in grp1 project) sees + Task ONLY, and NOT Invite
    mockMemberProjects.items = [
      {
        id: 'proj_g1',
        title: 'OBU Study Planner',
        track: 'Web & Cloud Engineering',
        description: 'Student project in Group 1',
        groupId: 'grp1',
        ownerUid: 's1',
        memberUids: ['s1', 's2'],
        tasks: [],
      },
    ]
    mockGroupProjects.items = []

    render(
      <AuthContext.Provider
        value={{
          currentUser: { uid: 's2' },
          profile: { uid: 's2', role: ROLES.STUDENT, groupIds: ['grp1'] },
          role: ROLES.STUDENT,
          accountStatus: ACCOUNT_STATUS.ACTIVE,
          isAdmin: false,
          isLeader: false,
          isStudent: true,
          isActive: true,
          isLoading: false,
        }}
      >
        <ProjectsWorkspace activeGroupId="grp1" />
      </AuthContext.Provider>
    )

    expect(screen.queryByRole('button', { name: /Invite/i })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /\+ Task/i })).toBeInTheDocument()
    cleanup()

    // Admin sees both Invite and + Task
    render(
      <AuthContext.Provider
        value={{
          currentUser: { uid: 'admin1' },
          profile: { uid: 'admin1', role: ROLES.ADMIN },
          role: ROLES.ADMIN,
          accountStatus: ACCOUNT_STATUS.ACTIVE,
          isAdmin: true,
          isLeader: false,
          isStudent: false,
          isActive: true,
          isLoading: false,
        }}
      >
        <ProjectsWorkspace activeGroupId="grp1" />
      </AuthContext.Provider>
    )

    expect(screen.getByRole('button', { name: /Invite/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /\+ Task/i })).toBeInTheDocument()
  })
})
