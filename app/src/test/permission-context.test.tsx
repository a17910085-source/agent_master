import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { act } from 'react'
import { PermissionProvider, usePermission } from '@/contexts/PermissionContext'
import { AUTH_UNAUTHORIZED_EVENT, tokenStorage } from '@/services/api/client'
import { makeUser } from './render'

const mocks = vi.hoisted(() => ({ getCurrentUser: vi.fn() }))

vi.mock('@/services/rbac', () => ({
  rbacService: { getCurrentUser: mocks.getCurrentUser },
}))

function Probe() {
  const { user, loading, error, permissions, isSuperuser, can } = usePermission()
  if (loading) return <div>loading</div>
  return (
    <div>
      <span data-testid="error">{error ?? ''}</span>
      <span data-testid="user">{user?.username ?? 'none'}</span>
      <span data-testid="permissions">{permissions.join(',')}</span>
      <span data-testid="superuser">{String(isSuperuser)}</span>
      <span data-testid="can-agent">{String(can('agent:list'))}</span>
    </div>
  )
}

describe('PermissionProvider', () => {
  beforeEach(() => {
    mocks.getCurrentUser.mockReset()
  })

  it('有 token 时加载 /users/me 并暴露权限上下文', async () => {
    tokenStorage.set('valid-token')
    mocks.getCurrentUser.mockResolvedValue(makeUser({
      username: 'operator',
      permissions: ['agent:*', 'prompt:*'],
      data_scope: 'own',
    }))

    render(<PermissionProvider><Probe /></PermissionProvider>)

    expect(screen.getByText('loading')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByTestId('user').textContent).toBe('operator'))
    expect(screen.getByTestId('permissions').textContent).toBe('agent:*,prompt:*')
    expect(screen.getByTestId('can-agent').textContent).toBe('true')
    expect(screen.getByTestId('superuser').textContent).toBe('false')
  })

  it('无 token 时不请求并保持未登录', async () => {
    render(<PermissionProvider><Probe /></PermissionProvider>)
    await waitFor(() => expect(screen.getByTestId('user').textContent).toBe('none'))
    expect(mocks.getCurrentUser).not.toHaveBeenCalled()
  })

  it('加载失败时记录错误并清空用户', async () => {
    tokenStorage.set('broken-token')
    mocks.getCurrentUser.mockRejectedValue(new Error('网络异常'))

    render(<PermissionProvider><Probe /></PermissionProvider>)

    await waitFor(() => expect(screen.getByTestId('error').textContent).toBe('网络异常'))
    expect(screen.getByTestId('user').textContent).toBe('none')
  })

  it('收到 unauthorized 事件后清空内存上下文', async () => {
    tokenStorage.set('valid-token')
    mocks.getCurrentUser.mockResolvedValue(makeUser({ username: 'viewer' }))

    render(<PermissionProvider><Probe /></PermissionProvider>)
    await waitFor(() => expect(screen.getByTestId('user').textContent).toBe('viewer'))

    act(() => {
      window.dispatchEvent(new CustomEvent(AUTH_UNAUTHORIZED_EVENT))
    })

    await waitFor(() => expect(screen.getByTestId('user').textContent).toBe('none'))
  })

  it('超管上下文 can 恒真', async () => {
    tokenStorage.set('admin-token')
    mocks.getCurrentUser.mockResolvedValue(makeUser({
      username: 'admin',
      is_superuser: true,
      permissions: ['*'],
      data_scope: 'all',
    }))

    render(<PermissionProvider><Probe /></PermissionProvider>)
    await waitFor(() => expect(screen.getByTestId('user').textContent).toBe('admin'))
    expect(screen.getByTestId('superuser').textContent).toBe('true')
    expect(screen.getByTestId('can-agent').textContent).toBe('true')
  })
})
