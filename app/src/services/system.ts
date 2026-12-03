import { USE_MOCK } from './config'
import { mockSystemService } from './mock/system'
import { apiSystemService } from './api/system'

export const systemService = USE_MOCK ? mockSystemService : apiSystemService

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
