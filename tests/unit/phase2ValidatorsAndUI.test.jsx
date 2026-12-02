import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import {
  validateAdminStudentUpdate,
  validateGroupInput,
  validateLeaderProfileInput,
  validatePreferenceSubmissionInput,
} from '../../functions/validators.js'
import CommunityGroupsPage from '../../src/pages/community/CommunityGroupsPage.jsx'
import { AuthContext } from '../../src/contexts/authContextValue.js'
import { ACCOUNT_STATUS, ROLES } from '../../src/config/constants.js'

vi.mock('../../src/services/groupService.js', () => ({
  subscribeToPublishedGroups: (cb) => {
    cb([
      {
        groupId: 'grp1',
        name: 'Web & Cloud Alpha',
        description: 'Building full-stack tools for OBU.',
        track: 'Web & Cloud Engineering',
        capacity: 12,
        memberCount: 1,
        leader: {
          uid: 'l1',
          fullName: 'Leader Alpha',
          username: 'leader_alpha',
          introduction: 'Passionate mentor in React & Firebase.',
          skills: ['React', 'Firebase'],
          photoUrl: '',
        },
        members: [
          {
            uid: 's1',
            fullName: 'Bona Tadesse',
            username: 'bona_dev',
            department: 'Computer Science',
            academicYear: '3rd Year',
          },
        ],
      },
    ])
    return vi.fn()
  },
}))

describe('Phase 2 Validators', () => {
  it('validates admin student profile update fields', () => {
    const ok = validateAdminStudentUpdate({
      fullName: 'Abebe Bikila',
      department: 'Computer Science',
      academicYear: '4th Year',
      bio: 'Systems builder',
    })
    expect(ok.isValid).toBe(true)

    const bad = validateAdminStudentUpdate({
      fullName: 'A',
      department: 'Invalid Dept',
      academicYear: '10th Year',
      bio: 'x'.repeat(301),
    })
    expect(bad.isValid).toBe(false)
    expect(bad.errors.fullName).toBeTruthy()
    expect(bad.errors.department).toBeTruthy()
    expect(bad.errors.academicYear).toBeTruthy()
    expect(bad.errors.bio).toBeTruthy()
  })

  it('validates leader profile input, skills deduplication, URL, and capacity', () => {
    const ok = validateLeaderProfileInput({
      introduction: 'Mentoring CS students in cloud architecture and testing.',
      skills: 'React, Firebase, React, Node.js',
      experience: '3 campus projects',
      photoUrl: 'https://example.com/avatar.png',
      groupDescription: 'Weekly build sprints',
      capacity: 15,
      isAvailableForPreference: true,
    })
    expect(ok.isValid).toBe(true)
    expect(ok.normalized.skills).toEqual(['React', 'Firebase', 'Node.js'])

    const bad = validateLeaderProfileInput({
      introduction: 'Too short',
      photoUrl: 'http://insecure.example.com/a.png',
      capacity: 0,
    })
    expect(bad.isValid).toBe(false)
    expect(bad.errors.introduction).toBeTruthy()
    expect(bad.errors.photoUrl).toBeTruthy()
    expect(bad.errors.capacity).toBeTruthy()
  })

  it('validates group input and preference selection limits', () => {
    expect(
      validateGroupInput({
        name: 'AI Builders',
        description: 'Applied machine learning study and project group.',
        track: 'AI & Data Science',
        capacity: 12,
        leaderUid: 'l1',
      }).isValid
    ).toBe(true)

    expect(
      validatePreferenceSubmissionInput({ rankedLeaderIds: ['l1', 'l2', 'l3'] }).isValid
    ).toBe(true)
    expect(
      validatePreferenceSubmissionInput({ rankedLeaderIds: ['l1', 'l1'] }).isValid
    ).toBe(false)
    expect(
      validatePreferenceSubmissionInput({ rankedLeaderIds: ['l1', 'l2', 'l3', 'l4'] }).isValid
    ).toBe(false)
  })
})

describe('CommunityGroupsPage privacy & rendering', () => {
  it('renders published group, leader profile, and sanitized members without PII', () => {
    render(
      <AuthContext.Provider
        value={{
          currentUser: { uid: 's1' },
          profile: { uid: 's1', fullName: 'Bona Tadesse', role: ROLES.STUDENT },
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
          <CommunityGroupsPage darkMode={true} setDarkMode={vi.fn()} />
        </MemoryRouter>
      </AuthContext.Provider>
    )

    expect(screen.getByText('Web & Cloud Alpha')).toBeInTheDocument()
    expect(screen.getByText('Leader Alpha')).toBeInTheDocument()
    expect(screen.getAllByText('Bona Tadesse').length).toBeGreaterThanOrEqual(2)
    expect(screen.queryByText(/@obu\.edu\.et/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/OBU\/202/i)).not.toBeInTheDocument()
  })
})
