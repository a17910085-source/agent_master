import { describe, expect, it } from 'vitest'
import { canAccess, hasAnyPermission, matchPermission } from '@/lib/permissions'
import {
  MAIN_MENU,
  ROUTE_PERMISSIONS,
  SYSTEM_MENU,
  getDefaultLandingPath,
  getRoutePermission,
} from '@/config/access'
import {
  PERMISSION_CATALOG,
  RESOURCE_LABELS,
  RESOURCE_ORDER,
} from '@/config/permission-catalog'

describe('matchPermission', () => {
  it('精确匹配命中', () => {
    expect(matchPermission(['agent:list'], 'agent:list')).toBe(true)
  })

  it('资源通配命中同资源动作，不命中其他资源', () => {
    expect(matchPermission(['agent:*'], 'agent:update')).toBe(true)
    expect(matchPermission(['agent:*'], 'prompt:update')).toBe(false)
  })

  it('全局通配命中任意权限码', () => {
    expect(matchPermission(['*'], 'system:settings')).toBe(true)
    expect(matchPermission(['*'], 'agent:delete')).toBe(true)
  })

  it('不支持字符串前缀通配', () => {
    expect(matchPermission(['agent:up*'], 'agent:update')).toBe(false)
  })

  it('空权限集合拒绝一切', () => {
    expect(matchPermission([], 'agent:list')).toBe(false)
  })

  it('hasAnyPermission 任一命中即通过', () => {
    expect(hasAnyPermission(['agent:list'], ['user:list', 'agent:list'])).toBe(true)
    expect(hasAnyPermission(['agent:list'], ['user:list', 'role:list'])).toBe(false)
  })
})

describe('canAccess', () => {
  it('超管恒真', () => {
    expect(canAccess(true, [], 'system:settings')).toBe(true)
  })

  it('仅登录（null/空数组）直接通过', () => {
    expect(canAccess(false, [], null)).toBe(true)
    expect(canAccess(false, [], [])).toBe(true)
  })

  it('普通用户按权限集合判定', () => {
    expect(canAccess(false, ['agent:*'], 'agent:delete')).toBe(true)
    expect(canAccess(false, ['agent:*'], 'user:delete')).toBe(false)
  })
})

describe('权限目录', () => {
  it('共 64 条业务权限码，P0=45 / P1=16 / P2=3', () => {
    expect(PERMISSION_CATALOG).toHaveLength(64)
    const counts = PERMISSION_CATALOG.reduce<Record<string, number>>((acc, item) => {
      acc[item.priority] = (acc[item.priority] ?? 0) + 1
      return acc
    }, {})
    expect(counts).toEqual({ P0: 45, P1: 16, P2: 3 })
  })

  it('编码唯一、格式为 resource:action、资源在固定清单内', () => {
    const codes = PERMISSION_CATALOG.map((item) => item.code)
    expect(new Set(codes).size).toBe(codes.length)
    PERMISSION_CATALOG.forEach((item) => {
      expect(item.code).toMatch(/^[a-z]+:[a-z-]+$/)
      expect(RESOURCE_ORDER).toContain(item.resource)
      expect(RESOURCE_LABELS[item.resource]).toBeTruthy()
    })
  })
})

describe('访问映射', () => {
  it('主菜单与路由映射权限一致', () => {
    MAIN_MENU.forEach((menu) => {
      expect(ROUTE_PERMISSIONS[menu.path]).toBe(menu.permission)
    })
  })

  it('系统菜单与路由映射权限一致', () => {
    SYSTEM_MENU.forEach((menu) => {
      expect(ROUTE_PERMISSIONS[menu.path]).toBe(menu.permission)
    })
  })

  it('所有路由所需权限都能在目录中找到', () => {
    const known = new Set(PERMISSION_CATALOG.map((item) => item.code))
    Object.entries(ROUTE_PERMISSIONS).forEach(([path, permission]) => {
      if (!permission) return
      const codes = Array.isArray(permission) ? permission : [permission]
      codes.forEach((code) => {
        expect(known.has(code), `${path} 引用了未登记权限 ${code}`).toBe(true)
      })
    })
  })

  it('静态路由优先于动态路由', () => {
    expect(getRoutePermission('/agents/123')).toBe('agent:list')
    expect(getRoutePermission('/agents/123/edit')).toBe('agent:update')
    expect(getRoutePermission('/agents/create')).toBe('agent:create')
    expect(getRoutePermission('/models/providers')).toBe('provider:list')
    expect(getRoutePermission('/tools/9/edit')).toBe('tool:update')
  })

  it('无业务权限用户默认落地个人中心', () => {
    expect(getDefaultLandingPath({ is_superuser: false, permissions: [] })).toBe('/profile')
  })

  it('按菜单顺序选择第一个有权限的路由', () => {
    expect(getDefaultLandingPath({ is_superuser: false, permissions: ['agent:list'] })).toBe('/agents')
    expect(getDefaultLandingPath({ is_superuser: true, permissions: ['*'] })).toBe('/')
    expect(getDefaultLandingPath(null)).toBe('/profile')
  })
})
