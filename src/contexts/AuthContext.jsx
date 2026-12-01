import { useCallback, useEffect, useRef, useState } from 'react'
import { AuthContext } from './authContextValue.js'
import { refreshCurrentToken, subscribeToAuthToken } from '../services/authService.js'
import { subscribeToUserProfile } from '../services/userService.js'
import { ACCOUNT_STATUS, ROLES } from '../config/constants.js'

const VALID_ROLES = Object.values(ROLES)
const VALID_STATUSES = Object.values(ACCOUNT_STATUS)

export function AuthProvider({ children }) {
  // undefined = resolving; null = signed out / failed; object = resolved
  const [currentUser, setCurrentUser] = useState(undefined)
  const [claims, setClaims] = useState(undefined)
  const [profile, setProfile] = useState(undefined)
  const [claimsError, setClaimsError] = useState(null)
  const [authError, setAuthError] = useState(null)

  const refreshAttemptedKeyRef = useRef(null)

  useEffect(() => {
    let unsubProfile = null
    let cancelled = false

    const unsubAuth = subscribeToAuthToken(async (firebaseUser) => {
      if (unsubProfile) {
        unsubProfile()
        unsubProfile = null
      }

      if (!firebaseUser) {
        refreshAttemptedKeyRef.current = null
        setCurrentUser(null)
        setClaims(null)
        setProfile(null)
        setClaimsError(null)
        setAuthError(null)
        return
      }

      setCurrentUser(firebaseUser)
      setClaims(undefined)
      setProfile(undefined)
      setClaimsError(null)
      setAuthError(null)

      try {
        const tokenResult = await firebaseUser.getIdTokenResult()
        if (!cancelled) {
          setClaims(tokenResult.claims ?? {})
        }
      } catch (err) {
        if (!cancelled) {
          setClaims(null)
          setClaimsError(err?.message || 'Unable to verify session claims.')
        }
      }

      if (cancelled) return

      unsubProfile = subscribeToUserProfile(
        firebaseUser.uid,
        (docData) => {
          setProfile(docData)
          if (!docData) return

          // Attempt at most one automatic force-refresh per (uid, role, status) snapshot
          // so freshly approved/promoted users pick up updated Custom Claims without looping.
          const syncKey = `${firebaseUser.uid}:${docData.role}:${docData.accountStatus}`
          firebaseUser
            .getIdTokenResult()
            .then((res) => {
              const claimsMismatch =
                res.claims?.role !== docData.role ||
                res.claims?.accountStatus !== docData.accountStatus

              if (claimsMismatch && refreshAttemptedKeyRef.current !== syncKey) {
                refreshAttemptedKeyRef.current = syncKey
                return firebaseUser.getIdTokenResult(true).then((fresh) => {
                  setClaims(fresh.claims ?? {})
                  setClaimsError(null)
                })
              }
              return null
            })
            .catch((err) => {
              setClaimsError(err?.message || 'Unable to refresh security claims.')
            })
        },
        (err) => {
          setProfile(null)
          setAuthError(err?.message || 'Failed to load account profile.')
        }
      )
    })

    return () => {
      cancelled = true
      if (unsubProfile) unsubProfile()
      unsubAuth()
    }
  }, [])

  const refreshSession = useCallback(async () => {
    try {
      setClaimsError(null)
      const freshClaims = await refreshCurrentToken()
      setClaims(freshClaims ?? null)
      return freshClaims
    } catch (err) {
      setClaimsError(err?.message || 'Unable to refresh session token.')
      return null
    }
  }, [])

  const isAuthenticated = Boolean(currentUser)
  const isLoading =
    currentUser === undefined ||
    (isAuthenticated && (claims === undefined || profile === undefined))

  const claimRole = claims?.role ?? null
  const claimStatus = claims?.accountStatus ?? null
  const profileRole = profile?.role ?? null
  const profileStatus = profile?.accountStatus ?? null

  const hasValidClaims = Boolean(
    claims && VALID_ROLES.includes(claimRole) && VALID_STATUSES.includes(claimStatus)
  )

  const hasRoleMismatch = Boolean(
    isAuthenticated &&
      !isLoading &&
      profile &&
      claims &&
      claimRole !== profileRole
  )

  const hasStatusMismatch = Boolean(
    isAuthenticated &&
      !isLoading &&
      profile &&
      claims &&
      claimStatus !== profileStatus
  )

  // Authoritative frontend role requires BOTH valid Custom Claims and matching Firestore profile.
  const role =
    !isLoading && hasValidClaims && profileRole === claimRole ? claimRole : null

  // Restrictive status precedence: non-active status in Firestore profile takes immediate effect.
  const accountStatus = profileStatus ?? claimStatus ?? null

  const isActive = Boolean(
    !isLoading &&
      isAuthenticated &&
      hasValidClaims &&
      profileStatus === ACCOUNT_STATUS.ACTIVE &&
      claimStatus === ACCOUNT_STATUS.ACTIVE &&
      role !== null
  )

  const isPending = Boolean(
    !isLoading && isAuthenticated && accountStatus === ACCOUNT_STATUS.PENDING
  )
  const isAdmin = isActive && role === ROLES.ADMIN
  const isLeader = isActive && role === ROLES.LEADER
  const isStudent = isActive && role === ROLES.STUDENT

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        claims,
        profile,
        role,
        accountStatus,
        hasValidClaims,
        hasRoleMismatch,
        hasStatusMismatch,
        isLoading,
        isAuthenticated,
        isActive,
        isPending,
        isAdmin,
        isLeader,
        isStudent,
        claimsError,
        authError,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
