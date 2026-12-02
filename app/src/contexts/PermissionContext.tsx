/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { AUTH_UNAUTHORIZED_EVENT, tokenStorage } from '@/services/api/client'
import { rbacService, type CurrentUserContext, type DataScope } from '@/services/rbac'
import { canAccess, type PermissionRequirement } from '@/lib/permissions'
import { resolveErrorMessage } from '@/lib/api-errors'

export interface PermissionContextValue {
  user: CurrentUserContext | null
  loading: boolean
  error: string | null
  permissions: string[]
  isSuperuser: boolean
  dataScope: DataScope
  can: (required: PermissionRequirement) => boolean
  refresh: () => Promise<CurrentUserContext | null>
  clear: () => void
}

export const PermissionContext = createContext<PermissionContextValue | null>(null)

export function PermissionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CurrentUserContext | null>(null)
  const [loading, setLoading] = useState<boolean>(() => Boolean(tokenStorage.get()))
  const [error, setError] = useState<string | null>(null)
  const requestId = useRef(0)

  const clear = useCallback(() => {
    requestId.current += 1
    setUser(null)
    setError(null)
    setLoading(false)
  }, [])

  const refresh = useCallback(async (): Promise<CurrentUserContext | null> => {
    if (!tokenStorage.get()) {
      clear()
      return null
    }
    const id = ++requestId.current
    setLoading(true)
    setError(null)
    try {
      const context = await rbacService.getCurrentUser()
      if (id === requestId.current) setUser(context)
      return context
    } catch (err) {
      if (id === requestId.current) {
        setUser(null)
        setError(resolveErrorMessage(err))
      }
      return null
    } finally {
      if (id === requestId.current) setLoading(false)
    }
  }, [clear])

  useEffect(() => {
    if (tokenStorage.get()) {
      void refresh()
    } else {
      setLoading(false)
    }
  }, [refresh])

  useEffect(() => {
    const onUnauthorized = () => clear()
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, onUnauthorized)
    return () => window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, onUnauthorized)
  }, [clear])

  const can = useCallback(
    (required: PermissionRequirement) =>
      canAccess(user?.is_superuser ?? false, user?.permissions ?? [], required),
    [user],
  )

  const value = useMemo<PermissionContextValue>(() => ({
    user,
    loading,
    error,
    permissions: user?.permissions ?? [],
    isSuperuser: user?.is_superuser ?? false,
    dataScope: user?.data_scope ?? 'none',
    can,
    refresh,
    clear,
  }), [user, loading, error, can, refresh, clear])

  return <PermissionContext.Provider value={value}>{children}</PermissionContext.Provider>
}

export function usePermission(): PermissionContextValue {
  const context = useContext(PermissionContext)
  if (!context) {
    throw new Error('usePermission 必须在 PermissionProvider 内使用')
  }
  return context
}

export function useCurrentUser(): CurrentUserContext | null {
  return usePermission().user
}
