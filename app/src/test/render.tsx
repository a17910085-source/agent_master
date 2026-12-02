import type { ReactElement, ReactNode } from 'react'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { PermissionContext, type PermissionContextValue } from '@/contexts/PermissionContext'
import { ToastProvider } from '@/contexts/ToastContext'
import { canAccess } from '@/lib/permissions'
import type { CurrentUserContext, DataScope } from '@/services/rbac'

export function makeUser(overrides: Partial<CurrentUserContext> = {}): CurrentUserContext {
  return {
    id: 1,
    username: 'admin',
    email: 'admin@example.com',
    is_active: true,
    is_superuser: false,
    roles: [{ id: 3, code: 'operator', name: '运营人员' }],
    permissions: [],
    data_scope: 'own',
    ...overrides,
  }
}

export function makePermissionValue(
  user: CurrentUserContext | null,
  overrides: Partial<PermissionContextValue> = {},
): PermissionContextValue {
  const permissions = user?.permissions ?? []
  const isSuperuser = user?.is_superuser ?? false
  return {
    user,
    loading: false,
    error: null,
    permissions,
    isSuperuser,
    dataScope: (user?.data_scope ?? 'none') as DataScope,
    can: (required) => canAccess(isSuperuser, permissions, required),
    refresh: async () => user,
    clear: () => {},
    ...overrides,
  }
}

interface RenderOptions {
  user?: CurrentUserContext | null
  route?: string
  valueOverrides?: Partial<PermissionContextValue>
  withToast?: boolean
}

export function renderWithPermissions(ui: ReactElement, options: RenderOptions = {}) {
  const { user = makeUser({ is_superuser: true, permissions: ['*'], data_scope: 'all' }), route = '/', valueOverrides, withToast = true } = options
  const value = makePermissionValue(user, valueOverrides)
  const content: ReactNode = withToast ? <ToastProvider>{ui}</ToastProvider> : ui
  return {
    value,
    ...render(
      <MemoryRouter initialEntries={[route]}>
        <PermissionContext.Provider value={value}>{content}</PermissionContext.Provider>
      </MemoryRouter>,
    ),
  }
}
