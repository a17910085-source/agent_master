import type { ReactNode } from 'react'
import { usePermission } from '@/contexts/PermissionContext'
import type { PermissionRequirement } from '@/lib/permissions'

interface CanProps {
  permission: PermissionRequirement
  children: ReactNode
  fallback?: ReactNode
}

/** 按钮/区块级权限控制；只改善体验，写操作以服务端结果为准。 */
export default function Can({ permission, children, fallback = null }: CanProps) {
  const { can } = usePermission()
  return <>{can(permission) ? children : fallback}</>
}
