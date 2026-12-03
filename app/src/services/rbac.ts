import { apiSystemService } from './api/system'

/** RBAC 页面统一入口：全部走真实 FastAPI 后端。 */
export const rbacService = apiSystemService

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
