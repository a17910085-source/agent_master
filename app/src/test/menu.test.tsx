import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import DashboardLayout from '@/layouts/DashboardLayout'
import { makeUser, renderWithPermissions } from './render'

function renderLayout(user = makeUser()) {
  return renderWithPermissions(
    <Routes>
      <Route path="/" element={<DashboardLayout />}>
        <Route index element={<div>outlet-content</div>} />
      </Route>
    </Routes>,
    { route: '/', user },
  )
}

describe('DashboardLayout 动态菜单', () => {
  it('仅显示有权限的主菜单', () => {
    renderLayout(makeUser({
      username: 'viewer',
      roles: [{ id: 4, code: 'viewer', name: '访客' }],
      permissions: ['agent:list'],
    }))

    expect(screen.getByText('Agent管理')).toBeInTheDocument()
    expect(screen.queryByText('模型管理')).not.toBeInTheDocument()
    expect(screen.queryByText('Prompt管理')).not.toBeInTheDocument()
    expect(screen.queryByText('数据统计')).not.toBeInTheDocument()
    expect(screen.queryByText('系统管理')).not.toBeInTheDocument()
  })

  it('系统分组在无任一子项权限时整体隐藏', () => {
    renderLayout(makeUser({ permissions: ['agent:list'] }))
    expect(screen.queryByText('系统管理')).not.toBeInTheDocument()
  })

  it('有部分系统权限时仅显示有权限的子项', async () => {
    const user = userEvent.setup()
    renderLayout(makeUser({ permissions: ['user:list'] }))
    expect(screen.getByText('系统管理')).toBeInTheDocument()

    await user.click(screen.getByText('系统管理'))
    expect(screen.getByText('用户管理')).toBeInTheDocument()
    expect(screen.queryByText('角色管理')).not.toBeInTheDocument()
    expect(screen.queryByText('权限管理')).not.toBeInTheDocument()
  })

  it('顶部展示当前用户名与角色，而非硬编码管理员', () => {
    renderLayout(makeUser({
      username: 'operator',
      roles: [{ id: 3, code: 'operator', name: '运营人员' }],
      permissions: ['agent:*'],
    }))
    expect(screen.getByText('operator')).toBeInTheDocument()
    expect(screen.getByText('运营人员')).toBeInTheDocument()
    expect(screen.queryByText('admin@example.com')).not.toBeInTheDocument()
  })

  it('超管显示全部已实现菜单与超级管理员身份', () => {
    renderLayout(makeUser({
      username: 'admin',
      is_superuser: true,
      permissions: ['*'],
      data_scope: 'all',
    }))
    expect(screen.getByText('Agent管理')).toBeInTheDocument()
    expect(screen.queryByText('数据统计')).not.toBeInTheDocument()
    expect(screen.queryByText('对话日志')).not.toBeInTheDocument()
    expect(screen.getByText('系统管理')).toBeInTheDocument()
    expect(screen.getByText('超级管理员')).toBeInTheDocument()
  })

  it('P1 未实现模块即使有权限也不展示', () => {
    renderLayout(makeUser({
      permissions: ['conversation:list', 'analytics:usage', 'system:audit'],
    }))
    expect(screen.queryByText('对话日志')).not.toBeInTheDocument()
    expect(screen.queryByText('数据统计')).not.toBeInTheDocument()
    expect(screen.queryByText('审计日志')).not.toBeInTheDocument()
  })
})
