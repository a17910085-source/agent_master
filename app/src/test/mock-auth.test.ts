import { beforeEach, describe, expect, it } from 'vitest'
import { MOCK_ACCOUNTS, mockAuthService } from '@/services/mock/auth'
import { resetMockRbacData } from '@/services/mock/rbac'
import { tokenStorage } from '@/services/api/client'

function readContext() {
  const raw = localStorage.getItem('mock_current_user')
  return raw ? JSON.parse(raw) as {
    username: string
    is_superuser: boolean
    permissions: string[]
    data_scope: string
    roles: { code: string }[]
  } : null
}

beforeEach(() => {
  resetMockRbacData()
})

describe('Mock 认证权限上下文', () => {
  it('提供四个演示账号：超管、运营、访客、无角色', () => {
    expect(MOCK_ACCOUNTS.map((item) => item.username)).toEqual(['admin', 'operator', 'viewer', 'norole'])
  })

  it('admin 登录获得 * 与 all 范围', async () => {
    await mockAuthService.login({ username: 'admin', password: '123456', captcha_key: '', captcha_code: '' })
    const context = readContext()
    expect(context?.is_superuser).toBe(true)
    expect(context?.permissions).toEqual(['*'])
    expect(context?.data_scope).toBe('all')
  })

  it('operator 登录获得业务通配权限与 own 范围', async () => {
    await mockAuthService.login({ username: 'operator', password: '123456', captcha_key: '', captcha_code: '' })
    const context = readContext()
    expect(context?.is_superuser).toBe(false)
    expect(context?.permissions).toContain('agent:*')
    expect(context?.permissions).toContain('knowledge:*')
    expect(context?.data_scope).toBe('own')
    expect(context?.roles.map((role) => role.code)).toContain('operator')
  })

  it('viewer 仅获得查看类权限', async () => {
    await mockAuthService.login({ username: 'viewer', password: '123456', captcha_key: '', captcha_code: '' })
    const context = readContext()
    expect(context?.permissions).not.toContain('agent:create')
    expect(context?.permissions).toContain('agent:list')
    expect(context?.data_scope).toBe('own')
  })

  it('norole 无任何业务权限且范围为 none', async () => {
    await mockAuthService.login({ username: 'norole', password: '123456', captcha_key: '', captcha_code: '' })
    const context = readContext()
    expect(context?.permissions).toEqual([])
    expect(context?.data_scope).toBe('none')
  })

  it('未知用户名回退到演示超管，保证 Mock 演示可用', async () => {
    await mockAuthService.login({ username: 'someone', password: '123456', captcha_key: '', captcha_code: '' })
    const context = readContext()
    expect(context?.username).toBe('admin')
    expect(context?.permissions).toEqual(['*'])
  })

  it('退出登录清理 token、用户与权限上下文', async () => {
    await mockAuthService.login({ username: 'operator', password: '123456', captcha_key: '', captcha_code: '' })
    tokenStorage.set('token')
    localStorage.setItem('user', '{}')

    mockAuthService.logout()

    expect(tokenStorage.get()).toBeNull()
    expect(localStorage.getItem('user')).toBeNull()
    expect(localStorage.getItem('mock_current_user')).toBeNull()
  })
})
