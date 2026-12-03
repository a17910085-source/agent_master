import { canAccess, type PermissionRequirement } from '@/lib/permissions'

export interface MenuConfig {
  path: string
  label: string
  permission: PermissionRequirement
  icon: string
}

export interface SystemMenuConfig {
  path: string
  label: string
  permission: PermissionRequirement
}

/** 侧边栏主菜单，顺序同时决定登录后的默认落地路由。 */
export const MAIN_MENU: MenuConfig[] = [
  { path: '/', label: '工作台', permission: 'dashboard:view', icon: 'dashboard' },
  { path: '/agents', label: 'Agent管理', permission: 'agent:list', icon: 'agent' },
  { path: '/models', label: '模型管理', permission: 'model:list', icon: 'model' },
  { path: '/prompts', label: 'Prompt管理', permission: 'prompt:list', icon: 'prompt' },
  { path: '/knowledge', label: '知识库', permission: 'knowledge:list', icon: 'knowledge' },
  { path: '/tools', label: '工具管理', permission: 'tool:list', icon: 'tool' },
  { path: '/conversations', label: '对话日志', permission: 'conversation:list', icon: 'conversation' },
  { path: '/analytics', label: '数据统计', permission: 'analytics:usage', icon: 'analytics' },
]

/** 系统管理分组；分组本身在任一子项可见时显示。 */
export const SYSTEM_MENU: SystemMenuConfig[] = [
  { path: '/system/users', label: '用户管理', permission: 'user:list' },
  { path: '/system/roles', label: '角色管理', permission: 'role:list' },
  { path: '/system/permissions', label: '权限管理', permission: 'permission:list' },
  { path: '/system/api-keys', label: 'API密钥', permission: 'system:api-key' },
  { path: '/system/audit', label: '审计日志', permission: 'system:audit' },
  { path: '/system/alerts', label: '告警规则', permission: 'system:alert' },
  { path: '/system/settings', label: '系统配置', permission: 'system:settings' },
]

/** 后端尚未实现的 P1 模块：菜单隐藏，直达路由显示占位页。 */
export const UNAVAILABLE_MODULES = new Set<string>([
  '/conversations',
  '/analytics',
  '/system/api-keys',
  '/system/audit',
  '/system/alerts',
  '/system/settings',
])

export function isModuleAvailable(path: string): boolean {
  return !UNAVAILABLE_MODULES.has(path)
}


export const ROUTE_PERMISSIONS: Record<string, PermissionRequirement> = {
  '/': 'dashboard:view',
  '/profile': null,
  '/settings': null,
  '/403': null,

  '/agents': 'agent:list',
  '/agents/create': 'agent:create',
  '/agents/:id': 'agent:list',
  '/agents/:id/edit': 'agent:update',
  '/agents/:id/test': 'agent:test',
  '/agents/:id/versions': 'agent:list',
  '/agents/:id/monitor': 'agent:monitor',

  '/models': 'model:list',
  '/models/create': 'model:create',
  '/models/:id/edit': 'model:update',
  '/models/:id/test': 'model:test',
  '/models/providers': 'provider:list',

  '/prompts': 'prompt:list',
  '/prompts/create': 'prompt:create',
  '/prompts/:id/edit': 'prompt:update',
  '/prompts/:id/versions': 'prompt:list',

  '/knowledge': 'knowledge:list',
  '/knowledge/create': 'knowledge:create',
  '/knowledge/:id': 'knowledge:list',
  '/knowledge/:id/documents': 'knowledge:list',
  '/knowledge/:id/segments': 'knowledge:list',
  '/knowledge/:id/test': 'knowledge:retrieval-test',

  '/tools': 'tool:list',
  '/tools/create': 'tool:create',
  '/tools/:id': 'tool:list',
  '/tools/:id/edit': 'tool:update',

  '/conversations': 'conversation:list',
  '/conversations/:id': 'conversation:read',

  '/analytics': 'analytics:usage',
  '/analytics/costs': 'analytics:cost',
  '/analytics/evaluation': 'analytics:evaluation',

  '/system/users': 'user:list',
  '/system/roles': 'role:list',
  '/system/permissions': 'permission:list',
  '/system/api-keys': 'system:api-key',
  '/system/audit': 'system:audit',
  '/system/alerts': 'system:alert',
  '/system/settings': 'system:settings',
}

export function routeTemplateMatches(template: string, pathname: string): boolean {  if (template === pathname) return true
  const templateParts = template.split('/').filter(Boolean)
  const pathParts = pathname.split('/').filter(Boolean)
  if (templateParts.length !== pathParts.length) return false
  return templateParts.every((part, index) =>
    part.startsWith(':') ? pathParts[index].length > 0 : part === pathParts[index],
  )
}

/**
 * 按“静态段优先、动态段靠后”的顺序解析路由权限，
 * 避免 `/users/me` 被 `/users/{id}` 之类的模板提前吞掉。
 */
export function getRoutePermission(pathname: string): PermissionRequirement | undefined {
  const entries = Object.entries(ROUTE_PERMISSIONS).sort((a, b) => {
    const score = (template: string) => template.split('/').filter((p) => p.startsWith(':')).length
    return score(a[0]) - score(b[0])
  })
  for (const [template, permission] of entries) {
    if (routeTemplateMatches(template, pathname)) return permission
  }
  return undefined
}

export interface PermissionSnapshot {
  is_superuser: boolean
  permissions: string[]
}

/** 登录后默认落地：第一个有权限的菜单，否则个人中心。 */
export function getDefaultLandingPath(user: PermissionSnapshot | null | undefined): string {
  if (!user) return '/profile'
  for (const menu of [...MAIN_MENU, ...SYSTEM_MENU]) {
    if (!isModuleAvailable(menu.path)) continue
    if (canAccess(user.is_superuser, user.permissions, menu.permission)) return menu.path
  }
  return '/profile'
}

export function canSeeAnySystemMenu(
  isSuperuser: boolean,
  permissions: readonly string[],
): boolean {
  return SYSTEM_MENU.some(
    (item) => isModuleAvailable(item.path) && canAccess(isSuperuser, permissions, item.permission),
  )
}
