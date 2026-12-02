import { USE_MOCK } from './config'
import { apiSystemService } from './api/system'
import { mockRbacService } from './mock/rbac'

/**
 * RBAC 页面统一入口：Mock 与真实后端返回同一形状，
 * 页面只依赖这里，不感知运行模式。
 */
export const rbacService = USE_MOCK ? mockRbacService : apiSystemService

export type {
  BackendUser,
  BackendUserWithRoles,
  BackendRole,
  BackendPermission,
  CurrentUserContext,
  CurrentUserRole,
  DataScope,
  PageResult,
} from './api/system'
