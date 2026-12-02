import { useCallback, useEffect, useMemo, useState } from 'react'
import { KeyRound, Plus, Search, ShieldCheck, Trash2, UserCheck, UserX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import Pagination from '@/components/Pagination'
import Can from '@/components/Can'
import { usePermission } from '@/contexts/PermissionContext'
import { useToast } from '@/contexts/ToastContext'
import { resolveErrorMessage } from '@/lib/api-errors'
import { rbacService, type BackendRole, type BackendUser } from '@/services/rbac'

const PAGE_SIZE = 10

function scopeLabel(scope?: string) {
  if (scope === 'all') return '全部数据'
  if (scope === 'own') return '仅本人'
  return '无范围'
}

function scopeClass(scope?: string) {
  return scope === 'all'
    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
    : 'border-slate-200 bg-slate-50 text-slate-600'
}

function isSameUser(a: { id: number | string }, b: { id: number | string } | null): boolean {
  return Boolean(b) && String(a.id) === String(b?.id)
}

// ---- 创建用户弹窗 ----
function CreateUserDialog({
  open,
  canAssignRole,
  onClose,
  onCreated,
}: {
  open: boolean
  canAssignRole: boolean
  onClose: () => void
  onCreated: () => void
}) {
  const { success } = useToast()
  const [form, setForm] = useState({ username: '', email: '', password: '' })
  const [roles, setRoles] = useState<BackendRole[]>([])
  const [selectedRoleIds, setSelectedRoleIds] = useState<number[]>([])
  const [loading, setLoading] = useState(false)
  const [formError, setFormError] = useState('')

  useEffect(() => {
    if (!open) return
    setForm({ username: '', email: '', password: '' })
    setSelectedRoleIds([])
    setFormError('')
    if (canAssignRole) {
      rbacService.getRoles().then(setRoles).catch(() => setRoles([]))
    }
  }, [open, canAssignRole])

  const toggleRole = (id: number) => {
    setSelectedRoleIds((prev) => prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id])
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!form.username || !form.email || !form.password) {
      setFormError('请填写用户名、邮箱与初始密码')
      return
    }
    setLoading(true)
    setFormError('')
    try {
      await rbacService.createUser({
        username: form.username,
        email: form.email,
        password: form.password,
        role_ids: canAssignRole && selectedRoleIds.length > 0 ? selectedRoleIds : undefined,
      })
      success('用户已创建', selectedRoleIds.length > 0 ? `已分配 ${selectedRoleIds.length} 个角色` : '该用户暂无角色，仅可访问个人中心')
      onCreated()
      onClose()
    } catch (err) {
      setFormError(resolveErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <Card className="w-full max-w-md shadow-2xl">
        <CardHeader><CardTitle>添加用户</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {([
              ['username', '用户名', 'text'],
              ['email', '邮箱', 'email'],
              ['password', '初始密码', 'password'],
            ] as const).map(([key, label, type]) => (
              <div key={key} className="space-y-1.5">
                <Label htmlFor={`create-${key}`}>{label}</Label>
                <Input
                  id={`create-${key}`}
                  type={type}
                  value={form[key]}
                  onChange={(event) => setForm((prev) => ({ ...prev, [key]: event.target.value }))}
                  disabled={loading}
                  autoComplete={key === 'password' ? 'new-password' : 'off'}
                />
              </div>
            ))}

            {canAssignRole && (
              <div className="space-y-2">
                <Label>角色（可选）</Label>
                <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-lg border p-2">
                  {roles.map((role) => (
                    <label key={role.id} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 hover:bg-slate-50">
                      <input
                        type="checkbox"
                        checked={selectedRoleIds.includes(role.id)}
                        onChange={() => toggleRole(role.id)}
                      />
                      <span className="text-sm">{role.name}</span>
                      <span className="text-xs text-muted-foreground">{role.code}</span>
                      <span className={`ml-auto rounded-full border px-2 py-0.5 text-[10px] ${scopeClass(role.data_scope)}`}>
                        {scopeLabel(role.data_scope)}
                      </span>
                    </label>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">不分配角色时，用户登录后仅可访问个人中心。</p>
              </div>
            )}

            {formError && <p className="text-sm text-red-500" role="alert">{formError}</p>}
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="outline" onClick={onClose} disabled={loading}>取消</Button>
              <Button type="submit" disabled={loading}>{loading ? '创建中...' : '创建'}</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

// ---- 分配角色弹窗 ----
function AssignRolesDialog({
  open,
  target,
  onClose,
  onSaved,
}: {
  open: boolean
  target: BackendUser | null
  onClose: () => void
  onSaved: () => void
}) {
  const { success, error } = useToast()
  const { isSuperuser } = usePermission()
  const [roles, setRoles] = useState<BackendRole[]>([])
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!open || !target) return
    setSelectedIds((target.roles ?? []).map((role) => role.id))
    rbacService.getRoles().then(setRoles).catch(() => setRoles([]))
  }, [open, target])

  const toggle = (id: number) => {
    setSelectedIds((prev) => prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id])
  }

  const handleSave = async () => {
    if (!target) return
    setLoading(true)
    try {
      await rbacService.assignUserRoles(Number(target.id), selectedIds)
      success('角色已更新', `已为「${target.username}」分配 ${selectedIds.length} 个角色`)
      onSaved()
      onClose()
    } catch (err) {
      error('分配角色失败', resolveErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  if (!open || !target) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <Card className="w-full max-w-md shadow-2xl">
        <CardHeader>
          <CardTitle>分配角色 — {target.username}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="max-h-72 space-y-1.5 overflow-y-auto rounded-lg border p-2">
            {roles.map((role) => {
              const blocked = Boolean(role.is_system) && !isSuperuser
              return (
                <label
                  key={role.id}
                  className={`flex items-center gap-2 rounded-md px-2 py-1.5 ${blocked ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:bg-slate-50'}`}
                  title={blocked ? '非超管不可分配系统角色' : undefined}
                >
                  <input
                    type="checkbox"
                    disabled={blocked}
                    checked={selectedIds.includes(role.id)}
                    onChange={() => toggle(role.id)}
                  />
                  <span className="text-sm">{role.name}</span>
                  <span className="text-xs text-muted-foreground">{role.code}</span>
                  {role.is_system && <Badge variant="secondary" className="text-[10px]">内置</Badge>}
                  <span className={`ml-auto rounded-full border px-2 py-0.5 text-[10px] ${scopeClass(role.data_scope)}`}>
                    {scopeLabel(role.data_scope)}
                  </span>
                </label>
              )
            })}
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="outline" onClick={onClose} disabled={loading}>取消</Button>
            <Button onClick={handleSave} disabled={loading}>{loading ? '保存中...' : '保存'}</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// ---- 重置密码弹窗 ----
function ResetPasswordDialog({
  open,
  target,
  onClose,
}: {
  open: boolean
  target: BackendUser | null
  onClose: () => void
}) {
  const { success } = useToast()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [formError, setFormError] = useState('')

  useEffect(() => {
    if (open) {
      setPassword('')
      setConfirm('')
      setFormError('')
    }
  }, [open])

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (password.length < 6) { setFormError('新密码至少 6 位'); return }
    if (password !== confirm) { setFormError('两次输入的密码不一致'); return }
    if (!target) return
    setLoading(true)
    try {
      await rbacService.resetUserPassword(Number(target.id), password)
      success('密码已重置', `「${target.username}」的旧 token 将立即失效`)
      onClose()
    } catch (err) {
      setFormError(resolveErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  if (!open || !target) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <Card className="w-full max-w-md shadow-2xl">
        <CardHeader><CardTitle>重置密码 — {target.username}</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="reset-password">新密码</Label>
              <Input id="reset-password" type="password" value={password}
                onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="reset-confirm">确认新密码</Label>
              <Input id="reset-confirm" type="password" value={confirm}
                onChange={(event) => setConfirm(event.target.value)} autoComplete="new-password" />
            </div>
            <p className="text-xs text-muted-foreground">重置后该用户此前签发的 token 立即失效，需要重新登录。</p>
            {formError && <p className="text-sm text-red-500" role="alert">{formError}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={loading}>取消</Button>
              <Button type="submit" disabled={loading}>{loading ? '提交中...' : '确认重置'}</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

export default function SystemUsers() {
  const { user: currentUser, can, isSuperuser } = usePermission()
  const { success, error } = useToast()
  const [users, setUsers] = useState<BackendUser[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const [createOpen, setCreateOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<BackendUser | null>(null)
  const [assignTarget, setAssignTarget] = useState<BackendUser | null>(null)
  const [resetTarget, setResetTarget] = useState<BackendUser | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await rbacService.getUsers({ page, page_size: PAGE_SIZE, keyword: search || undefined })
      setUsers(res.items)
      setTotal(res.total)
    } catch (err) {
      error('加载用户失败', resolveErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [page, search, error])

  useEffect(() => { void load() }, [load])

  const handleSearch = (value: string) => {
    setSearch(value)
    setPage(1)
  }

  const handleToggleStatus = async (target: BackendUser) => {
    try {
      await rbacService.updateUserStatus(Number(target.id), !target.is_active)
      success(target.is_active ? '用户已禁用' : '用户已启用', target.username)
      void load()
    } catch (err) {
      error('更新状态失败', resolveErrorMessage(err))
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await rbacService.deleteUser(Number(deleteTarget.id))
      success('用户已删除', '其个人资源保留为孤儿资源，未级联删除')
      void load()
    } catch (err) {
      error('删除失败', resolveErrorMessage(err))
    } finally {
      setDeleteTarget(null)
    }
  }

  const stats = useMemo(() => {
    const active = users.filter((item) => item.is_active).length
    const noRole = users.filter((item) => (item.roles ?? []).length === 0).length
    return { active, disabled: users.length - active, noRole }
  }, [users])

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">用户管理</h1>
          <p className="mt-1 text-muted-foreground">管理账号状态、角色分配与密码重置</p>
        </div>
        <Can permission="user:create">
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />添加用户
          </Button>
        </Can>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: '总用户数', value: total, hint: '全部账号' },
          { label: '当前页启用', value: stats.active, hint: 'is_active = true' },
          { label: '当前页禁用', value: stats.disabled, hint: '登录即 40101' },
          { label: '当前页无角色', value: stats.noRole, hint: '仅个人中心' },
        ].map((item) => (
          <Card key={item.label} className="border-slate-200/70">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">{item.label}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{item.value}</div>
              <p className="mt-1 text-xs text-muted-foreground">{item.hint}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-slate-200/70">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
          <CardTitle className="text-base">用户列表</CardTitle>
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="搜索用户名、邮箱..."
              value={search}
              onChange={(event) => handleSearch(event.target.value)}
              className="pl-9"
              aria-label="搜索用户"
            />
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">ID</TableHead>
                <TableHead>用户名</TableHead>
                <TableHead>邮箱</TableHead>
                <TableHead>角色</TableHead>
                <TableHead className="w-24">状态</TableHead>
                <TableHead className="w-44 text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={6} className="py-10 text-center text-muted-foreground">加载中...</TableCell></TableRow>
              ) : users.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="py-10 text-center text-muted-foreground">暂无用户</TableCell></TableRow>
              ) : users.map((row) => {
                const self = isSameUser(row, currentUser)
                const roles = row.roles ?? []
                const superuserBlocked = Boolean(row.is_superuser) && !isSuperuser
                return (
                  <TableRow key={row.id}>
                    <TableCell className="text-sm text-muted-foreground">{row.id}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{row.username}</span>
                        {row.is_superuser && <Badge className="bg-slate-900 text-white">超管</Badge>}
                        {self && <Badge variant="outline">本人</Badge>}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">{row.email}</TableCell>
                    <TableCell>
                      {roles.length === 0 ? (
                        <Badge variant="secondary">无角色</Badge>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {roles.map((role) => (
                            <Badge key={role.id} variant="outline" title={`${role.code} · ${scopeLabel(role.data_scope)}`}>
                              {role.name}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={row.is_active ? 'default' : 'secondary'}>
                        {row.is_active ? '启用' : '禁用'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <Can permission="user:update">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            title={self ? '不能禁用自己' : (row.is_active ? '禁用' : '启用')}
                            disabled={self || superuserBlocked}
                            onClick={() => handleToggleStatus(row)}
                          >
                            {row.is_active ? <UserX className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}
                          </Button>
                        </Can>
                        <Can permission="user:reset-password">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            title={superuserBlocked ? '仅超管可重置超管密码' : '重置密码'}
                            disabled={superuserBlocked}
                            onClick={() => setResetTarget(row)}
                          >
                            <KeyRound className="h-4 w-4" />
                          </Button>
                        </Can>
                        <Can permission="user:assign-role">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            title={self && !isSuperuser ? '不能修改自己的角色' : '分配角色'}
                            disabled={(self && !isSuperuser) || superuserBlocked}
                            onClick={() => setAssignTarget(row)}
                          >
                            <ShieldCheck className="h-4 w-4" />
                          </Button>
                        </Can>
                        <Can permission="user:delete">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            title={self ? '不能删除自己' : '删除用户'}
                            disabled={self || superuserBlocked}
                            onClick={() => setDeleteTarget(row)}
                          >
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        </Can>
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
          <Pagination page={page} total={total} pageSize={PAGE_SIZE} onChange={setPage} />
        </CardContent>
      </Card>

      <CreateUserDialog
        open={createOpen}
        canAssignRole={can('user:assign-role')}
        onClose={() => setCreateOpen(false)}
        onCreated={() => void load()}
      />
      <AssignRolesDialog
        open={Boolean(assignTarget)}
        target={assignTarget}
        onClose={() => setAssignTarget(null)}
        onSaved={() => void load()}
      />
      <ResetPasswordDialog
        open={Boolean(resetTarget)}
        target={resetTarget}
        onClose={() => setResetTarget(null)}
      />

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除用户</AlertDialogTitle>
            <AlertDialogDescription>
              确定要删除「{deleteTarget?.username}」吗？删除后其个人资源将保留为孤儿资源，不会被级联删除；此操作无法撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-red-600 text-white hover:bg-red-700">删除</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
