import { apiSystemService } from './api/system'

/** 系统管理统一入口：全部走真实 FastAPI 后端。 */
export const systemService = apiSystemService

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
