import { useCallback, useEffect, useMemo, useState } from 'react'
import { Edit, Lock, Plus, Search, ShieldCheck, Trash2, Users } from 'lucide-react'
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
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import Pagination from '@/components/Pagination'
import Can from '@/components/Can'
import { useToast } from '@/contexts/ToastContext'
import { resolveErrorMessage } from '@/lib/api-errors'
import { rbacService, type BackendPermission, type BackendRole, type DataScope } from '@/services/rbac'
import { RESOURCE_LABELS, RESOURCE_ORDER } from '@/config/permission-catalog'

const PAGE_SIZE = 10

function scopeLabel(scope?: DataScope) {
  if (scope === 'all') return '全部数据'
  if (scope === 'own') return '仅本人'
  return '无范围'
}

function scopeClass(scope?: DataScope) {
  return scope === 'all'
    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
    : 'border-slate-200 bg-slate-50 text-slate-600'
}

function permissionCount(role: BackendRole): string {
  if (role.code === 'admin' || role.permissions.some((item) => item.code === '*')) return '全部'
  return String(role.permissions.length)
}

// ---- 创建/编辑角色弹窗 ----
function RoleFormDialog({
  open,
  role,
  onClose,
  onSaved,
}: {
  open: boolean
  role: BackendRole | null
  onClose: () => void
  onSaved: () => void
}) {
  const { success, error } = useToast()
  const [form, setForm] = useState<{ code: string; name: string; description: string; data_scope: DataScope }>({
    code: '',
    name: '',
    description: '',
    data_scope: 'own',
  })
  const [loading, setLoading] = useState(false)
  const [formError, setFormError] = useState('')

  useEffect(() => {
    if (!open) return
    setForm({
      code: role?.code ?? '',
      name: role?.name ?? '',
      description: role?.description ?? '',
      data_scope: role?.data_scope ?? 'own',
    })
    setFormError('')
  }, [open, role])

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!form.code.trim() || !form.name.trim()) {
      setFormError('请填写角色编码与名称')
      return
    }
    setLoading(true)
    setFormError('')
    try {
      if (role) {
        await rbacService.updateRole(Number(role.id), {
          name: form.name.trim(),
          description: form.description.trim() || undefined,
          data_scope: form.data_scope,
        })
        success('角色已更新', role.name)
      } else {
        await rbacService.createRole({
          code: form.code.trim(),
          name: form.name.trim(),
          description: form.description.trim() || undefined,
          data_scope: form.data_scope,
        })
        success('角色已创建', form.name.trim())
      }
      onSaved()
      onClose()
    } catch (err) {
      setFormError(resolveErrorMessage(err))
      error(role ? '更新角色失败' : '创建角色失败', resolveErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  if (!open) return null
  const systemLocked = Boolean(role?.is_system)
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <Card className="w-full max-w-md shadow-2xl">
        <CardHeader><CardTitle>{role ? '编辑角色' : '创建角色'}</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="role-code">角色编码</Label>
              <Input
                id="role-code"
                value={form.code}
                onChange={(event) => setForm((prev) => ({ ...prev, code: event.target.value }))}
                placeholder="如 operator"
                disabled={loading || Boolean(role)}
              />
              <p className="text-xs text-muted-foreground">编码创建后不可修改，用于权限映射。</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="role-name">角色名称</Label>
              <Input
                id="role-name"
                value={form.name}
                onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
                disabled={loading}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="role-description">描述</Label>
              <Input
                id="role-description"
                value={form.description}
                onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
                placeholder="可选"
                disabled={loading}
              />
            </div>
            <div className="space-y-1.5">
              <Label>数据范围</Label>
              <Select
                value={form.data_scope}
                onValueChange={(value: DataScope) => setForm((prev) => ({ ...prev, data_scope: value }))}
                disabled={loading || (systemLocked && role?.data_scope === 'all')}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="own">仅本人数据（own）</SelectItem>
                  <SelectItem value="all">全部数据（all）</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {systemLocked ? '系统角色数据范围固定，不可修改。' : '数据范围只能收紧，不能替代权限码；新建角色默认仅本人。'}
              </p>
            </div>
            {formError && <p className="text-sm text-red-500" role="alert">{formError}</p>}
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="outline" onClick={onClose} disabled={loading}>取消</Button>
              <Button type="submit" disabled={loading}>{loading ? '保存中...' : '保存'}</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

// ---- 分配权限弹窗 ----
function AssignPermissionsDialog({
  open,
  role,
  onClose,
  onSaved,
}: {
  open: boolean
  role: BackendRole | null
  onClose: () => void
  onSaved: () => void
}) {
  const { success, error } = useToast()
  const [permissions, setPermissions] = useState<BackendPermission[]>([])
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [loading, setLoading] = useState(false)

  const readOnly = role?.code === 'admin' || Boolean(role?.permissions.some((item) => item.code === '*'))

  useEffect(() => {
    if (!open || !role) return
    setSelectedIds(role.permissions.filter((item) => item.code !== '*').map((item) => item.id))
    rbacService.getPermissions().then(setPermissions).catch(() => setPermissions([]))
  }, [open, role])

  const groups = useMemo(() => {
    const map = new Map<string, BackendPermission[]>()
    permissions.forEach((item) => {
      const resource = item.resource ?? item.code.split(':')[0]
      map.set(resource, [...(map.get(resource) ?? []), item])
    })
    return [...map.entries()].sort((a, b) => RESOURCE_ORDER.indexOf(a[0]) - RESOURCE_ORDER.indexOf(b[0]))
  }, [permissions])

  const toggle = (id: number) => {
    if (readOnly) return
    setSelectedIds((prev) => prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id])
  }

  const handleSave = async () => {
    if (!role || readOnly) return
    setLoading(true)
    try {
      await rbacService.assignRolePermissions(Number(role.id), selectedIds)
      success('权限已更新', `${role.name} 现拥有 ${selectedIds.length} 条权限`)
      onSaved()
      onClose()
    } catch (err) {
      error('分配权限失败', resolveErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  if (!open || !role) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <Card className="flex max-h-[85vh] w-full max-w-2xl flex-col shadow-2xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            分配权限 — {role.name}
            {readOnly && <Badge variant="secondary">全部权限（只读）</Badge>}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex min-h-0 flex-1 flex-col">
          {readOnly ? (
            <div className="rounded-xl border border-dashed border-emerald-200 bg-emerald-50/60 p-4 text-sm leading-6 text-emerald-800">
              系统角色权限固定为全部（`*`），不可增减。若需调整，请创建自定义角色并分配。
            </div>
          ) : (
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
              {groups.map(([resource, items]) => (
                <div key={resource} className="rounded-lg border">
                  <div className="flex items-center justify-between border-b bg-slate-50 px-3 py-2">
                    <span className="text-xs font-semibold text-slate-600">{RESOURCE_LABELS[resource] ?? resource}</span>
                    <span className="text-[11px] text-slate-400">{items.length} 条</span>
                  </div>
                  <div className="grid gap-1 p-2 sm:grid-cols-2">
                    {items.map((item) => (
                      <label key={item.id} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 hover:bg-slate-50">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(item.id)}
                          onChange={() => toggle(item.id)}
                        />
                        <span className="text-xs font-medium text-slate-700">{item.code}</span>
                        <span className="truncate text-[11px] text-slate-400">{item.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="mt-4 flex items-center justify-between gap-2 border-t pt-4">
            <p className="text-xs text-muted-foreground">
              {readOnly ? '系统角色权限由代码维护' : `已选择 ${selectedIds.length} 条权限`}
            </p>
            <div className="flex gap-2">
              <Button variant="outline" onClick={onClose} disabled={loading}>关闭</Button>
              {!readOnly && (
                <Button onClick={handleSave} disabled={loading}>{loading ? '保存中...' : '保存'}</Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default function SystemRoles() {
  const { success, error } = useToast()
  const [roles, setRoles] = useState<BackendRole[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const [formOpen, setFormOpen] = useState(false)
  const [editRole, setEditRole] = useState<BackendRole | null>(null)
  const [assignRole, setAssignRole] = useState<BackendRole | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<BackendRole | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await rbacService.searchRoles({ page, page_size: PAGE_SIZE, keyword: search || undefined })
      setRoles(res.items)
      setTotal(res.total)
    } catch (err) {
      error('加载角色失败', resolveErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [page, search, error])

  useEffect(() => { void load() }, [load])

  const handleSearch = (value: string) => {
    setSearch(value)
    setPage(1)
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await rbacService.deleteRole(Number(deleteTarget.id))
      success('角色已删除', deleteTarget.name)
      void load()
    } catch (err) {
      error('删除失败', resolveErrorMessage(err))
    } finally {
      setDeleteTarget(null)
    }
  }

  const stats = useMemo(() => {
    const system = roles.filter((role) => role.is_system).length
    const allScope = roles.filter((role) => role.data_scope === 'all').length
    const refs = roles.reduce((sum, role) => sum + (role.user_count ?? 0), 0)
    return { system, allScope, refs }
  }, [roles])

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">角色管理</h1>
          <p className="mt-1 text-muted-foreground">管理角色权限集合、数据范围与系统内置角色</p>
        </div>
        <Can permission="role:create">
          <Button onClick={() => { setEditRole(null); setFormOpen(true) }}>
            <Plus className="mr-2 h-4 w-4" />创建角色
          </Button>
        </Can>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: '角色总数', value: total },
          { label: '系统内置', value: stats.system },
          { label: '数据范围 all', value: stats.allScope },
          { label: '当前页引用用户', value: stats.refs },
        ].map((item) => (
          <Card key={item.label} className="border-slate-200/70">
            <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">{item.label}</CardTitle></CardHeader>
            <CardContent><div className="text-2xl font-bold">{item.value}</div></CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-slate-200/70">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
          <CardTitle className="text-base">角色列表</CardTitle>
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="搜索角色名称、编码..."
              value={search}
              onChange={(event) => handleSearch(event.target.value)}
              className="pl-9"
              aria-label="搜索角色"
            />
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">ID</TableHead>
                <TableHead>编码</TableHead>
                <TableHead>名称</TableHead>
                <TableHead>数据范围</TableHead>
                <TableHead>类型</TableHead>
                <TableHead>用户数</TableHead>
                <TableHead>权限数</TableHead>
                <TableHead className="w-36 text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={8} className="py-10 text-center text-muted-foreground">加载中...</TableCell></TableRow>
              ) : roles.length === 0 ? (
                <TableRow><TableCell colSpan={8} className="py-10 text-center text-muted-foreground">暂无角色</TableCell></TableRow>
              ) : roles.map((role) => {
                const deleteBlocked = Boolean(role.is_system) || (role.user_count ?? 0) > 0
                return (
                  <TableRow key={role.id}>
                    <TableCell className="text-sm text-muted-foreground">{role.id}</TableCell>
                    <TableCell>
                      <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">{role.code}</code>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{role.name}</div>
                      <div className="text-xs text-muted-foreground">{role.description || '-'}</div>
                    </TableCell>
                    <TableCell>
                      <span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${scopeClass(role.data_scope)}`}>
                        {scopeLabel(role.data_scope)}
                      </span>
                    </TableCell>
                    <TableCell>
                      {role.is_system
                        ? <Badge className="gap-1 bg-slate-900 text-white"><Lock className="h-3 w-3" />内置</Badge>
                        : <Badge variant="outline">自定义</Badge>}
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1 text-sm">
                        <Users className="h-3.5 w-3.5 text-slate-400" />
                        {role.user_count ?? 0}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm">{permissionCount(role)}</TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <Can permission="role:update">
                          <Button variant="ghost" size="icon-sm" title="编辑角色"
                            onClick={() => { setEditRole(role); setFormOpen(true) }}>
                            <Edit className="h-4 w-4" />
                          </Button>
                        </Can>
                        <Can permission="role:assign-permission">
                          <Button variant="ghost" size="icon-sm" title="分配权限"
                            onClick={() => setAssignRole(role)}>
                            <ShieldCheck className="h-4 w-4" />
                          </Button>
                        </Can>
                        <Can permission="role:delete">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            title={role.is_system ? '系统角色不可删除' : (role.user_count ?? 0) > 0 ? `角色仍被 ${role.user_count} 个用户引用` : '删除角色'}
                            disabled={deleteBlocked}
                            onClick={() => setDeleteTarget(role)}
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

      <RoleFormDialog
        open={formOpen}
        role={editRole}
        onClose={() => setFormOpen(false)}
        onSaved={() => void load()}
      />
      <AssignPermissionsDialog
        open={Boolean(assignRole)}
        role={assignRole}
        onClose={() => setAssignRole(null)}
        onSaved={() => void load()}
      />

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除角色</AlertDialogTitle>
            <AlertDialogDescription>
              确定要删除角色「{deleteTarget?.name}」吗？删除后其权限关联将级联移除，此操作无法撤销。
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
