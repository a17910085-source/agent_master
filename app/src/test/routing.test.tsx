import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import RequirePermission from '@/components/RequirePermission'
import AuthGuard from '@/components/AuthGuard'
import Forbidden from '@/pages/errors/Forbidden'
import { tokenStorage } from '@/services/api/client'
import { makeUser, renderWithPermissions } from './render'

function GuardedApp({ permission }: { permission: string | null }) {
  return (
    <Routes>
      <Route path="/agents" element={
        <RequirePermission permission={permission}><div>agents-page</div></RequirePermission>
      } />
      <Route path="/profile" element={<div>profile-page</div>} />
      <Route path="/403" element={<div>forbidden-page</div>} />
      <Route path="/login" element={<div>login-page</div>} />
    </Routes>
  )
}

describe('RequirePermission', () => {
  it('有权限时渲染子路由', () => {
    renderWithPermissions(<GuardedApp permission="agent:list" />, {
      route: '/agents',
      user: makeUser({ permissions: ['agent:list'] }),
    })
    expect(screen.getByText('agents-page')).toBeInTheDocument()
  })

  it('缺少权限时跳转 /403', () => {
    renderWithPermissions(<GuardedApp permission="agent:list" />, {
      route: '/agents',
      user: makeUser({ permissions: ['prompt:list'] }),
    })
    expect(screen.getByText('forbidden-page')).toBeInTheDocument()
  })

  it('通配权限 agent:* 可进入', () => {
    renderWithPermissions(<GuardedApp permission="agent:list" />, {
      route: '/agents',
      user: makeUser({ permissions: ['agent:*'] }),
    })
    expect(screen.getByText('agents-page')).toBeInTheDocument()
  })

  it('超管绕过权限判定', () => {
    renderWithPermissions(<GuardedApp permission="system:settings" />, {
      route: '/agents',
      user: makeUser({ is_superuser: true, permissions: ['*'] }),
    })
    expect(screen.getByText('agents-page')).toBeInTheDocument()
  })

  it('仅登录路由（null 权限）允许普通登录用户', () => {
    renderWithPermissions(<GuardedApp permission={null} />, {
      route: '/agents',
      user: makeUser({ permissions: [] }),
    })
    expect(screen.getByText('agents-page')).toBeInTheDocument()
  })
})

describe('AuthGuard', () => {
  it('无 token 时跳转登录页', () => {
    renderWithPermissions(
      <Routes>
        <Route path="/agents" element={<AuthGuard><div>protected</div></AuthGuard>} />
        <Route path="/login" element={<div>login-page</div>} />
      </Routes>,
      { route: '/agents', user: makeUser() },
    )
    expect(screen.getByText('login-page')).toBeInTheDocument()
  })

  it('有 token 且上下文就绪时渲染受保护内容', () => {
    tokenStorage.set('token')
    renderWithPermissions(
      <Routes>
        <Route path="/agents" element={<AuthGuard><div>protected</div></AuthGuard>} />
      </Routes>,
      { route: '/agents', user: makeUser() },
    )
    expect(screen.getByText('protected')).toBeInTheDocument()
  })
})

describe('Forbidden 页面', () => {
  it('提供返回工作台与个人中心入口，并按权限落地', async () => {
    const user = userEvent.setup()
    renderWithPermissions(
      <Routes>
        <Route path="/403" element={<Forbidden />} />
        <Route path="/agents" element={<div>agents-landing</div>} />
        <Route path="/profile" element={<div>profile-landing</div>} />
      </Routes>,
      { route: '/403', user: makeUser({ permissions: ['agent:list'] }) },
    )

    await user.click(screen.getByRole('button', { name: /返回工作台/ }))
    await waitFor(() => expect(screen.getByText('agents-landing')).toBeInTheDocument())
  })

  it('个人中心按钮始终可用', async () => {
    const user = userEvent.setup()
    renderWithPermissions(
      <Routes>
        <Route path="/403" element={<Forbidden />} />
        <Route path="/profile" element={<div>profile-landing</div>} />
      </Routes>,
      { route: '/403', user: makeUser({ permissions: [] }) },
    )

    await user.click(screen.getByRole('button', { name: /个人中心/ }))
    await waitFor(() => expect(screen.getByText('profile-landing')).toBeInTheDocument())
  })
})
