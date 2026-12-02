import { apiClient } from './client'

export type DataScope = 'all' | 'own' | 'none'

export interface BackendPermission {
  id: number
  code: string
  name: string
  description: string | null
  resource?: string
  action?: string
  priority?: 'P0' | 'P1' | 'P2'
}

export interface BackendRole {
  id: number
  code: string
  name: string
  description: string | null
  permissions: BackendPermission[]
  data_scope?: DataScope
  is_system?: boolean
  user_count?: number
}

export interface BackendUser {
  id: number
  username: string
  email: string
  is_active: boolean
  is_superuser?: boolean
  roles?: BackendRole[]
}

export interface BackendUserWithRoles extends BackendUser {
  roles: BackendRole[]
}

export interface CurrentUserRole {
  id: number
  code: string
  name: string
}

/** `GET /users/me` 的权限上下文（PRD 10.5）。 */
export interface CurrentUserContext {
  id: number
  username: string
  email: string
  is_active: boolean
  is_superuser: boolean
  roles: CurrentUserRole[]
  permissions: string[]
  data_scope: DataScope
  menus?: string[]
}

export interface PageResult<T> {
  items: T[]
  total: number
  page: number
  page_size: number
}

export const apiSystemService = {
  // ---- 用户 ----
  async getUsers(params?: { page?: number; page_size?: number; keyword?: string }): Promise<PageResult<BackendUser>> {
    return apiClient.get('/users/search', { params: params as Record<string, unknown> })
  },

  async getUser(id: number): Promise<BackendUserWithRoles> {
    return apiClient.get(`/users/${id}`)
  },

  async createUser(data: {
    username: string
    email: string
    password: string
    role_ids?: number[]
  }): Promise<BackendUser> {
    return apiClient.post('/users', data)
  },

  async updateUser(id: number, data: { email: string }): Promise<BackendUser> {
    return apiClient.put(`/users/${id}`, data)
  },

  async updateUserStatus(id: number, isActive: boolean): Promise<BackendUser> {
    return apiClient.put(`/users/${id}/status`, { is_active: isActive })
  },

  async resetUserPassword(id: number, newPassword: string): Promise<void> {
    return apiClient.put(`/users/${id}/password`, { new_password: newPassword })
  },

  async changeOwnPassword(data: { old_password: string; new_password: string }): Promise<void> {
    return apiClient.put('/users/me/password', data)
  },

  async deleteUser(id: number): Promise<void> {
    return apiClient.delete(`/users/${id}`)
  },

  async assignUserRoles(userId: number, roleIds: number[]): Promise<BackendUserWithRoles> {
    return apiClient.put(`/users/${userId}/roles`, { role_ids: roleIds })
  },

  async getCurrentUser(): Promise<CurrentUserContext> {
    return apiClient.get('/users/me')
  },

  // ---- 角色 ----
  async getRoles(): Promise<BackendRole[]> {
    return apiClient.get('/roles/')
  },

  async searchRoles(params?: { page?: number; page_size?: number; keyword?: string }): Promise<PageResult<BackendRole>> {
    return apiClient.get('/roles/search', { params: params as Record<string, unknown> })
  },

  async getRole(id: number): Promise<BackendRole> {
    return apiClient.get(`/roles/${id}`)
  },

  async createRole(data: {
    code: string
    name: string
    description?: string
    data_scope?: DataScope
  }): Promise<BackendRole> {
    return apiClient.post('/roles', data)
  },

  async updateRole(id: number, data: {
    name?: string
    description?: string
    data_scope?: DataScope
  }): Promise<BackendRole> {
    return apiClient.put(`/roles/${id}`, data)
  },

  async deleteRole(id: number): Promise<void> {
    return apiClient.delete(`/roles/${id}`)
  },

  async assignRolePermissions(roleId: number, permissionIds: number[]): Promise<BackendRole> {
    return apiClient.put(`/roles/${roleId}/permissions`, { permission_ids: permissionIds })
  },

  // ---- 权限 ----
  async getPermissions(): Promise<BackendPermission[]> {
    return apiClient.get('/permissions/')
  },

  async searchPermissions(params?: { page?: number; page_size?: number; keyword?: string }): Promise<PageResult<BackendPermission>> {
    return apiClient.get('/permissions/search', { params: params as Record<string, unknown> })
  },

  async createPermission(data: { code: string; name: string; description?: string }): Promise<BackendPermission> {
    return apiClient.post('/permissions', data)
  },

  async updatePermission(id: number, data: { name?: string; description?: string }): Promise<BackendPermission> {
    return apiClient.put(`/permissions/${id}`, data)
  },

  async deletePermission(id: number): Promise<void> {
    return apiClient.delete(`/permissions/${id}`)
  },

  // ---- P1 系统管理（后端未实现，保留类型占位） ----
  async getApiKeys(_params?: unknown): Promise<never> {
    throw new Error('API 密钥接口待实现（P1）')
  },

  async createApiKey(_data: unknown): Promise<never> {
    throw new Error('API 密钥接口待实现（P1）')
  },

  async deleteApiKey(_id: string): Promise<void> {
    throw new Error('API 密钥接口待实现（P1）')
  },

  async getAuditLogs(_params?: unknown): Promise<never> {
    throw new Error('审计日志接口待实现（P1）')
  },

  async getSystemAlerts(_params?: unknown): Promise<never> {
    throw new Error('告警规则接口待实现（P1）')
  },

  async acknowledgeAlert(_id: string): Promise<void> {
    throw new Error('告警规则接口待实现（P1）')
  },

  async resolveAlert(_id: string): Promise<void> {
    throw new Error('告警规则接口待实现（P1）')
  },

  async getSettings(): Promise<never> {
    throw new Error('系统配置接口待实现（P1）')
  },

  async updateSettings(_data: unknown): Promise<never> {
    throw new Error('系统配置接口待实现（P1）')
  },
}
