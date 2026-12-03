import { USE_MOCK } from './config'
import { mockRbacService } from './mock/rbac'
import { apiSystemService } from './api/system'

/** RBAC 页面统一入口：Mock 与真实后端返回同一形状，页面不感知运行模式。 */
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
