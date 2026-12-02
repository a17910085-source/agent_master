import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { usePermission } from '@/contexts/PermissionContext'
import { LoadingScreen, ContextErrorState } from '@/components/AuthState'
import type { PermissionRequirement } from '@/lib/permissions'

interface RequirePermissionProps {
  permission: PermissionRequirement
  children: ReactNode
}

/** 路由级权限守卫；与菜单共用 `config/access.ts` 的映射。 */
export default function RequirePermission({ permission, children }: RequirePermissionProps) {
  const { loading, error, user, can, refresh } = usePermission()

  if (loading) return <LoadingScreen />
  if (error || !user) return <ContextErrorState message={error} onRetry={refresh} />
  if (!can(permission)) return <Navigate to="/403" replace />
  return <>{children}</>
}
