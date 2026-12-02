import type {
  BackendPermission,
  BackendRole,
  BackendUser,
  BackendUserWithRoles,
  CurrentUserContext,
  DataScope,
  PageResult,
} from '@/services/api/system'
import { ApiError } from '@/services/api/client'
import { PERMISSION_CATALOG } from '@/config/permission-catalog'

export const MOCK_CURRENT_USER_KEY = 'mock_current_user'

interface MockUserRecord {
  id: number
  username: string
  email: string
  is_active: boolean
  is_superuser: boolean
  role_ids: number[]
}

interface MockRoleRecord {
  id: number
  code: string
  name: string
  description: string
  data_scope: DataScope
  is_system: boolean
  permission_codes: string[]
}

export const MOCK_PERMISSIONS: BackendPermission[] = [
  ...PERMISSION_CATALOG.map((item, index) => ({
    id: index + 1,
    code: item.code,
    name: item.name,
    description: item.description,
    resource: item.resource,
    action: item.action,
    priority: item.priority,
  })),
  // 通配授权项：角色可持有，但不计入 64 条业务权限目录
  ...(['agent', 'prompt', 'knowledge', 'tool'] as const).map((resource, index) => ({
    id: PERMISSION_CATALOG.length + index + 1,
    code: `${resource}:*`,
    name: `${resource} 全部动作`,
    description: `授予 ${resource} 资源下的全部动作`,
    resource,
    action: '*',
  })),
]

const permissionIdByCode = new Map(MOCK_PERMISSIONS.map((item) => [item.code, item.id]))

const seedUsers = (): MockUserRecord[] => [
  { id: 1, username: 'admin', email: 'admin@example.com', is_active: true, is_superuser: true, role_ids: [1] },
  { id: 2, username: 'operator', email: 'operator@example.com', is_active: true, is_superuser: false, role_ids: [3] },
  { id: 3, username: 'viewer', email: 'viewer@example.com', is_active: true, is_superuser: false, role_ids: [4] },
  { id: 4, username: 'zhangsan', email: 'zhangsan@example.com', is_active: true, is_superuser: false, role_ids: [2] },
  { id: 5, username: 'lisi', email: 'lisi@example.com', is_active: false, is_superuser: false, role_ids: [3] },
  { id: 6, username: 'norole', email: 'norole@example.com', is_active: true, is_superuser: false, role_ids: [] },
]

const seedRoles = (): MockRoleRecord[] => [
  {
    id: 1,
    code: 'admin',
    name: '管理员',
    description: '系统内置角色，拥有全部权限',
    data_scope: 'all',
    is_system: true,
    permission_codes: ['*'],
  },
  {
    id: 2,
    code: 'developer',
    name: '开发者',
    description: '创建和管理 Agent、Prompt、知识库与工具',
    data_scope: 'own',
    is_system: false,
    permission_codes: [
      'dashboard:view', 'agent:*', 'prompt:*', 'knowledge:*', 'tool:*',
      'model:list', 'provider:list',
    ],
  },
  {
    id: 3,
    code: 'operator',
    name: '运营人员',
    description: '管理自己的业务资产，模型与供应商只读',
    data_scope: 'own',
    is_system: false,
    permission_codes: [
      'dashboard:view', 'agent:*', 'prompt:*', 'knowledge:*', 'tool:*',
      'model:list', 'provider:list', 'conversation:list', 'conversation:read', 'analytics:usage',
    ],
  },
  {
    id: 4,
    code: 'viewer',
    name: '访客',
    description: '仅可查看 Agent 列表与统计',
    data_scope: 'own',
    is_system: false,
    permission_codes: ['agent:list', 'conversation:list', 'analytics:usage'],
  },
]

let users: MockUserRecord[] = seedUsers()
let roles: MockRoleRecord[] = seedRoles()
let nextUserId = 100
let nextRoleId = 100

export function resetMockRbacData() {
  users = seedUsers()
  roles = seedRoles()
  nextUserId = 100
  nextRoleId = 100
  localStorage.removeItem(MOCK_CURRENT_USER_KEY)
}

function toRole(record: MockRoleRecord): BackendRole {
  return {
    id: record.id,
    code: record.code,
    name: record.name,
    description: record.description,
    data_scope: record.data_scope,
    is_system: record.is_system,
    user_count: users.filter((user) => user.role_ids.includes(record.id)).length,
    permissions: record.permission_codes
      .map((code) => MOCK_PERMISSIONS.find((item) => item.code === code))
      .filter((item): item is BackendPermission => Boolean(item)),
  }
}

function toUser(record: MockUserRecord): BackendUser {
  return {
    id: record.id,
    username: record.username,
    email: record.email,
    is_active: record.is_active,
    is_superuser: record.is_superuser,
    roles: record.role_ids
      .map((roleId) => roles.find((role) => role.id === roleId))
      .filter((role): role is MockRoleRecord => Boolean(role))
      .map(toRole),
  }
}

function effectivePermissions(record: MockUserRecord): string[] {
  if (record.is_superuser) return ['*']
  const codes = new Set<string>()
  record.role_ids.forEach((roleId) => {
    roles.find((role) => role.id === roleId)?.permission_codes.forEach((code) => codes.add(code))
  })
  return [...codes]
}

function effectiveScope(record: MockUserRecord): DataScope {
  if (record.is_superuser) return 'all'
  const owned = record.role_ids
    .map((roleId) => roles.find((role) => role.id === roleId))
    .filter((role): role is MockRoleRecord => Boolean(role))
  if (owned.some((role) => role.data_scope === 'all')) return 'all'
  return owned.length > 0 ? 'own' : 'none'
}

export function buildMockContext(username: string): CurrentUserContext {
  const record = users.find((user) => user.username === username)
    ?? users.find((user) => user.username === 'admin')!
  return {
    ...toUser(record),
    is_superuser: record.is_superuser,
    roles: record.role_ids
      .map((roleId) => roles.find((role) => role.id === roleId))
      .filter((role): role is MockRoleRecord => Boolean(role))
      .map((role) => ({ id: role.id, code: role.code, name: role.name })),
    permissions: effectivePermissions(record),
    data_scope: effectiveScope(record),
  }
}

export function saveMockContext(username: string): CurrentUserContext {
  const context = buildMockContext(username)
  localStorage.setItem(MOCK_CURRENT_USER_KEY, JSON.stringify(context))
  return context
}

function getStoredContext(): CurrentUserContext | null {
  const raw = localStorage.getItem(MOCK_CURRENT_USER_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as CurrentUserContext
  } catch {
    return null
  }
}

function currentUser(): CurrentUserContext {
  const stored = getStoredContext()
  if (stored) {
    const record = users.find((user) => user.id === stored.id)
    if (record) return { ...stored, ...toUser(record), permissions: effectivePermissions(record), data_scope: effectiveScope(record) }
    return stored
  }
  return saveMockContext('admin')
}

function findUser(id: number): MockUserRecord {
  const user = users.find((item) => item.id === id)
  if (!user) throw new ApiError('用户不存在', 200, 404, null)
  return user
}

function findRole(id: number): MockRoleRecord {
  const role = roles.find((item) => item.id === id)
  if (!role) throw new ApiError('角色不存在', 200, 404, null)
  return role
}

function activeSuperuserCount(): number {
  return users.filter((user) => user.is_superuser && user.is_active).length
}

function assertNotSelf(user: MockUserRecord, action: string) {
  if (user.id === currentUser().id) {
    throw new ApiError(`不能${action}自己`, 409, 40901, null)
  }
}

function assertSuperuserProtection(target: MockUserRecord, action: string) {
  const context = currentUser()
  if (target.is_superuser && !context.is_superuser) {
    throw new ApiError(`无权${action}超管账号`, 409, 40907, null)
  }
}

export const mockRbacService = {
  async getCurrentUser(): Promise<CurrentUserContext> {
    return currentUser()
  },

  async getUsers(params?: { page?: number; page_size?: number; keyword?: string }): Promise<PageResult<BackendUser>> {
    const keyword = params?.keyword?.toLowerCase()
    const filtered = users.filter((user) =>
      !keyword || user.username.toLowerCase().includes(keyword) || user.email.toLowerCase().includes(keyword),
    )
    const page = params?.page || 1
    const pageSize = params?.page_size || 10
    const start = (page - 1) * pageSize
    return {
      items: filtered.slice(start, start + pageSize).map(toUser),
      total: filtered.length,
      page,
      page_size: pageSize,
    }
  },

  async getUser(id: number): Promise<BackendUserWithRoles> {
    return { ...toUser(findUser(id)), roles: toUser(findUser(id)).roles ?? [] }
  },

  async createUser(data: {
    username: string
    email: string
    password: string
    role_ids?: number[]
  }): Promise<BackendUser> {
    if (users.some((user) => user.username === data.username)) {
      throw new ApiError('用户名已存在', 200, 400, null)
    }
    const record: MockUserRecord = {
      id: nextUserId++,
      username: data.username,
      email: data.email,
      is_active: true,
      is_superuser: false,
      role_ids: data.role_ids ?? [],
    }
    users.push(record)
    return toUser(record)
  },

  async updateUser(id: number, data: { email: string }): Promise<BackendUser> {
    const user = findUser(id)
    user.email = data.email
    return toUser(user)
  },

  async updateUserStatus(id: number, isActive: boolean): Promise<BackendUser> {
    const user = findUser(id)
    if (!isActive) {
      assertNotSelf(user, '禁用')
      assertSuperuserProtection(user, '禁用')
      if (user.is_superuser && activeSuperuserCount() <= 1) {
        throw new ApiError('不能禁用最后一个超管', 409, 40902, null)
      }
    }
    user.is_active = isActive
    return toUser(user)
  },

  async resetUserPassword(id: number, _newPassword: string): Promise<void> {
    const user = findUser(id)
    assertSuperuserProtection(user, '重置密码')
  },

  async changeOwnPassword(_data: { old_password: string; new_password: string }): Promise<void> {
    // Mock 模式不保存密码，仅验证调用链
  },

  async deleteUser(id: number): Promise<void> {
    const user = findUser(id)
    assertNotSelf(user, '删除')
    assertSuperuserProtection(user, '删除')
    if (user.is_superuser && activeSuperuserCount() <= 1) {
      throw new ApiError('不能删除最后一个超管', 409, 40902, null)
    }
    users = users.filter((item) => item.id !== id)
  },

  async assignUserRoles(userId: number, roleIds: number[]): Promise<BackendUserWithRoles> {
    const user = findUser(userId)
    assertSuperuserProtection(user, '分配角色')
    user.role_ids = roleIds
    return this.getUser(userId)
  },

  async getRoles(): Promise<BackendRole[]> {
    return roles.map(toRole)
  },

  async searchRoles(params?: { page?: number; page_size?: number; keyword?: string }): Promise<PageResult<BackendRole>> {
    const keyword = params?.keyword?.toLowerCase()
    const filtered = roles.filter((role) =>
      !keyword || role.name.toLowerCase().includes(keyword) || role.code.toLowerCase().includes(keyword),
    )
    const page = params?.page || 1
    const pageSize = params?.page_size || 10
    const start = (page - 1) * pageSize
    return {
      items: filtered.slice(start, start + pageSize).map(toRole),
      total: filtered.length,
      page,
      page_size: pageSize,
    }
  },

  async getRole(id: number): Promise<BackendRole> {
    return toRole(findRole(id))
  },

  async createRole(data: {
    code: string
    name: string
    description?: string
    data_scope?: DataScope
  }): Promise<BackendRole> {
    if (roles.some((role) => role.code === data.code)) {
      throw new ApiError('角色编码已存在', 200, 400, null)
    }
    const context = currentUser()
    if (!context.is_superuser && data.data_scope === 'all' && context.data_scope !== 'all') {
      throw new ApiError('数据范围不能超过操作者自身', 409, 40906, null)
    }
    const record: MockRoleRecord = {
      id: nextRoleId++,
      code: data.code,
      name: data.name,
      description: data.description ?? '',
      data_scope: data.data_scope ?? 'own',
      is_system: false,
      permission_codes: [],
    }
    roles.push(record)
    return toRole(record)
  },

  async updateRole(id: number, data: {
    name?: string
    description?: string
    data_scope?: DataScope
  }): Promise<BackendRole> {
    const role = findRole(id)
    if (role.is_system && data.data_scope && data.data_scope !== role.data_scope) {
      throw new ApiError('系统角色数据范围不可修改', 409, 40903, null)
    }
    if (data.name !== undefined) role.name = data.name
    if (data.description !== undefined) role.description = data.description
    if (data.data_scope !== undefined) role.data_scope = data.data_scope
    return toRole(role)
  },

  async deleteRole(id: number): Promise<void> {
    const role = findRole(id)
    if (role.is_system) throw new ApiError('系统角色不可删除', 409, 40903, null)
    const count = users.filter((user) => user.role_ids.includes(id)).length
    if (count > 0) throw new ApiError(`角色仍被 ${count} 个用户引用`, 409, 40904, null)
    roles = roles.filter((item) => item.id !== id)
  },

  async assignRolePermissions(roleId: number, permissionIds: number[]): Promise<BackendRole> {
    const role = findRole(roleId)
    if (role.is_system) throw new ApiError('系统角色权限固定为全部', 409, 40903, null)
    role.permission_codes = permissionIds
      .map((id) => MOCK_PERMISSIONS.find((item) => item.id === id)?.code)
      .filter((code): code is string => Boolean(code))
    return toRole(role)
  },

  async getPermissions(): Promise<BackendPermission[]> {
    return MOCK_PERMISSIONS
  },

  permissionId(code: string): number | undefined {
    return permissionIdByCode.get(code)
  },
}
