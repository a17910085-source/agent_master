import { beforeEach, describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SystemPermissions from '@/pages/system/Permissions'
import SystemUsers from '@/pages/system/Users'
import SystemRoles from '@/pages/system/Roles'
import { resetMockRbacData } from '@/services/mock/rbac'
import { makeUser, renderWithPermissions } from './render'

const adminUser = makeUser({
  username: 'admin',
  is_superuser: true,
  permissions: ['*'],
  data_scope: 'all',
})

beforeEach(() => {
  resetMockRbacData()
})

describe('权限管理页（P0 只读）', () => {
  it('展示 64 条权限目录且没有新建/编辑/删除入口', async () => {
    renderWithPermissions(<SystemPermissions />, { user: adminUser })

    expect(await screen.findByText('权限总数')).toBeInTheDocument()
    expect(await screen.findByText('agent:list')).toBeInTheDocument()
    expect(screen.getByText('64')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /创建权限/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /编辑/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /删除/ })).not.toBeInTheDocument()
  })

  it('支持按权限码搜索并保留资源分组', async () => {
    const user = userEvent.setup()
    renderWithPermissions(<SystemPermissions />, { user: adminUser })
    await screen.findByText('agent:list')

    await user.type(screen.getByLabelText('搜索权限'), 'knowledge:upload')
    await waitFor(() => expect(screen.getByText('knowledge:upload')).toBeInTheDocument())
    expect(screen.queryByText('agent:list')).not.toBeInTheDocument()
    expect(screen.getByText('知识库')).toBeInTheDocument()
  })
})

describe('用户管理页', () => {
  it('超管可见新增、启停、重置密码、分配角色与删除操作', async () => {
    renderWithPermissions(<SystemUsers />, { user: adminUser })

    expect(await screen.findByText('admin@example.com')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /添加用户/ })).toBeInTheDocument()
    expect(screen.getAllByTitle('重置密码').length).toBeGreaterThan(0)
    expect(screen.getAllByTitle('分配角色').length).toBeGreaterThan(0)
    expect(screen.getAllByTitle('删除用户').length).toBeGreaterThan(0)
  })

  it('无 user:create / user:delete 时不渲染对应按钮', async () => {
    renderWithPermissions(<SystemUsers />, {
      user: makeUser({ permissions: ['user:list'] }),
    })
    await screen.findByText('admin@example.com')
    expect(screen.queryByRole('button', { name: /添加用户/ })).not.toBeInTheDocument()
    expect(screen.queryByTitle('删除用户')).not.toBeInTheDocument()
    expect(screen.queryByTitle('重置密码')).not.toBeInTheDocument()
  })

  it('禁止删除与禁用自己', async () => {
    renderWithPermissions(<SystemUsers />, { user: adminUser })
    await screen.findByText('admin@example.com')

    expect(screen.getByTitle('不能删除自己')).toBeDisabled()
    expect(screen.getByTitle('不能禁用自己')).toBeDisabled()
  })

  it('无角色用户展示“无角色”标识', async () => {
    renderWithPermissions(<SystemUsers />, { user: adminUser })
    expect(await screen.findByText('norole@example.com')).toBeInTheDocument()
    expect(screen.getAllByText('无角色').length).toBeGreaterThan(0)
  })

  it('创建用户弹窗支持可选角色并展示数据范围', async () => {
    const user = userEvent.setup()
    renderWithPermissions(<SystemUsers />, { user: adminUser })
    await screen.findByText('admin@example.com')

    await user.click(screen.getByRole('button', { name: /添加用户/ }))
    expect(screen.getByText('角色（可选）')).toBeInTheDocument()
    expect(screen.getAllByText(/全部数据|仅本人/).length).toBeGreaterThan(0)
    expect(screen.getByText(/不分配角色时/)).toBeInTheDocument()
  })

  it('重置密码弹窗要求二次确认', async () => {
    const user = userEvent.setup()
    renderWithPermissions(<SystemUsers />, { user: adminUser })
    await screen.findByText('admin@example.com')

    await user.click(screen.getAllByTitle('重置密码')[0])
    expect(screen.getByLabelText('新密码')).toBeInTheDocument()
    expect(screen.getByLabelText('确认新密码')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '确认重置' })).toBeInTheDocument()
  })
})

describe('角色管理页', () => {
  it('展示数据范围、内置标识与引用用户数', async () => {
    renderWithPermissions(<SystemRoles />, { user: adminUser })
    expect(await screen.findByText('管理员')).toBeInTheDocument()
    expect(screen.getByText('内置')).toBeInTheDocument()
    expect(screen.getAllByText('全部数据').length).toBeGreaterThan(0)
    expect(screen.getAllByText('仅本人').length).toBeGreaterThan(0)
    expect(screen.getByText('用户数')).toBeInTheDocument()
  })

  it('系统角色不可删除，引用中的角色删除按钮禁用', async () => {
    renderWithPermissions(<SystemRoles />, { user: adminUser })
    await screen.findByText('管理员')

    expect(screen.getByTitle('系统角色不可删除')).toBeDisabled()
    expect(screen.getAllByTitle(/角色仍被 \d+ 个用户引用/).length).toBeGreaterThan(0)
  })

  it('admin 权限分配为只读，不提供保存按钮', async () => {
    const user = userEvent.setup()
    renderWithPermissions(<SystemRoles />, { user: adminUser })
    await screen.findByText('管理员')

    await user.click(screen.getAllByTitle('分配权限')[0])
    expect(screen.getByText('全部权限（只读）')).toBeInTheDocument()
    expect(screen.getByText(/系统角色权限固定为全部/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '保存' })).not.toBeInTheDocument()
  })

  it('创建角色表单默认仅本人数据', async () => {
    const user = userEvent.setup()
    renderWithPermissions(<SystemRoles />, { user: adminUser })
    await screen.findByText('管理员')

    await user.click(screen.getByRole('button', { name: /创建角色/ }))
    expect(screen.getAllByText('数据范围').length).toBeGreaterThan(0)
    expect(screen.getAllByText('仅本人数据（own）').length).toBeGreaterThan(0)
    expect(screen.getByText(/新建角色默认仅本人/)).toBeInTheDocument()
  })

  it('无 role:create / role:delete 时不渲染对应入口', async () => {
    renderWithPermissions(<SystemRoles />, {
      user: makeUser({ permissions: ['role:list'] }),
    })
    await screen.findByText('管理员')
    expect(screen.queryByRole('button', { name: /创建角色/ })).not.toBeInTheDocument()
    expect(screen.queryByTitle('系统角色不可删除')).not.toBeInTheDocument()
  })
})
