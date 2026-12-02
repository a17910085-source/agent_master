import { useCallback, useEffect, useMemo, useState } from 'react'
import { BookOpen, KeyRound, Search, ShieldCheck } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { rbacService, type BackendPermission } from '@/services/rbac'
import { RESOURCE_LABELS, RESOURCE_ORDER } from '@/config/permission-catalog'
import { useToast } from '@/contexts/ToastContext'
import { resolveErrorMessage } from '@/lib/api-errors'

const PRIORITY_STYLES: Record<string, string> = {
  P0: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  P1: 'bg-amber-50 text-amber-700 border-amber-200',
  P2: 'bg-slate-100 text-slate-600 border-slate-200',
}

const RESOURCE_STYLES: Record<string, string> = {
  dashboard: 'bg-sky-50 text-sky-700',
  user: 'bg-indigo-50 text-indigo-700',
  role: 'bg-violet-50 text-violet-700',
  permission: 'bg-fuchsia-50 text-fuchsia-700',
  agent: 'bg-blue-50 text-blue-700',
  prompt: 'bg-amber-50 text-amber-700',
  knowledge: 'bg-emerald-50 text-emerald-700',
  tool: 'bg-orange-50 text-orange-700',
  model: 'bg-cyan-50 text-cyan-700',
  provider: 'bg-teal-50 text-teal-700',
  conversation: 'bg-rose-50 text-rose-700',
  analytics: 'bg-lime-50 text-lime-700',
  system: 'bg-slate-100 text-slate-700',
}

export default function SystemPermissions() {
  const { error } = useToast()
  const [permissions, setPermissions] = useState<BackendPermission[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await rbacService.getPermissions()
      // 仅展示 64 条业务权限目录；通配授权项（如 agent:*）由角色维护，不进入目录统计
      setPermissions(data.filter((item) => item.priority))
    } catch (err) {
      error('加载权限目录失败', resolveErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [error])

  useEffect(() => { void load() }, [load])

  const counts = useMemo(() => {
    return permissions.reduce<Record<string, number>>((acc, item) => {
      const key = item.priority ?? 'P0'
      acc[key] = (acc[key] ?? 0) + 1
      return acc
    }, {})
  }, [permissions])

  const filtered = useMemo(() => {
    const keyword = search.trim().toLowerCase()
    if (!keyword) return permissions
    return permissions.filter((item) =>
      item.code.toLowerCase().includes(keyword) ||
      item.name.toLowerCase().includes(keyword) ||
      (item.description ?? '').toLowerCase().includes(keyword),
    )
  }, [permissions, search])

  const groups = useMemo(() => {
    const map = new Map<string, BackendPermission[]>()
    filtered.forEach((item) => {
      const resource = item.resource ?? item.code.split(':')[0]
      map.set(resource, [...(map.get(resource) ?? []), item])
    })
    return [...map.entries()].sort(
      (a, b) => RESOURCE_ORDER.indexOf(a[0]) - RESOURCE_ORDER.indexOf(b[0]),
    )
  }, [filtered])

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">权限管理</h1>
          <p className="mt-1 text-muted-foreground">
            权限码是系统元数据，由代码注册表与迁移脚本维护；P0 阶段目录只读。
          </p>
        </div>
        <Badge variant="outline" className="gap-1.5 px-3 py-1.5">
          <BookOpen className="h-3.5 w-3.5" />
          只读目录
        </Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="border-slate-200/70">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">权限总数</CardTitle></CardHeader>
          <CardContent className="flex items-center gap-3">
            <div className="text-2xl font-bold">{permissions.length}</div>
            <KeyRound className="h-5 w-5 text-muted-foreground" />
          </CardContent>
        </Card>
        {(['P0', 'P1', 'P2'] as const).map((priority) => (
          <Card key={priority} className="border-slate-200/70">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">{priority} 权限</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{counts[priority] ?? 0}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
        <div className="relative min-w-[240px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="搜索权限码、名称或说明..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="pl-9"
            aria-label="搜索权限"
          />
        </div>
        <p className="text-xs text-slate-500">
          共 {filtered.length} 条，{groups.length} 个资源分组
        </p>
      </div>

      {loading ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground">加载中...</CardContent></Card>
      ) : groups.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground">没有匹配的权限</CardContent></Card>
      ) : (
        <div className="space-y-5">
          {groups.map(([resource, items]) => (
            <Card key={resource} className="overflow-hidden border-slate-200/70">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b bg-slate-50/60 py-3">
                <div className="flex items-center gap-2">
                  <span className={`rounded-md px-2 py-1 text-xs font-semibold ${RESOURCE_STYLES[resource] ?? 'bg-slate-100 text-slate-700'}`}>
                    {RESOURCE_LABELS[resource] ?? resource}
                  </span>
                  <CardTitle className="text-sm font-medium text-slate-600">
                    {items.length} 条权限
                  </CardTitle>
                </div>
                <ShieldCheck className="h-4 w-4 text-slate-400" />
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y">
                  {items.map((item) => (
                    <div key={item.code} className="flex flex-wrap items-center gap-3 px-4 py-3">
                      <code className="min-w-[190px] rounded bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">
                        {item.code}
                      </code>
                      <span className="text-sm font-medium text-slate-800">{item.name}</span>
                      <span className="min-w-[180px] flex-1 text-xs text-slate-500">
                        {item.description ?? '-'}
                      </span>
                      <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${PRIORITY_STYLES[item.priority ?? 'P0']}`}>
                        {item.priority ?? 'P0'}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <p className="rounded-xl border border-dashed border-slate-200 bg-white p-4 text-xs leading-5 text-slate-500">
        说明：`permission:create` / `permission:update` / `permission:delete` 为 P2 能力，P0 不提供维护入口；
        P1 权限码随对应业务模块接口上线后生效。系统保留权限 `*` 仅由内置 `admin` 角色持有，不在本目录展示。
      </p>
    </div>
  )
}
