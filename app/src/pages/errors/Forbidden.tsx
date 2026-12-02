import { useNavigate } from 'react-router-dom'
import { Home, ShieldX, UserRound } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { usePermission } from '@/contexts/PermissionContext'
import { getDefaultLandingPath } from '@/config/access'

export default function Forbidden() {
  const navigate = useNavigate()
  const { user } = usePermission()
  const landing = getDefaultLandingPath(user)

  return (
    <div className="flex min-h-[calc(100dvh-4rem)] items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-sm">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <ShieldX className="h-8 w-8" />
        </div>
        <p className="mt-6 text-sm font-semibold tracking-[0.2em] text-rose-500">403 FORBIDDEN</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">无访问权限</h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-slate-500">
          当前账号没有访问该页面的权限。如需开通，请联系系统管理员调整角色或权限。
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button onClick={() => navigate(landing, { replace: true })}>
            <Home className="mr-2 h-4 w-4" />
            返回工作台
          </Button>
          <Button variant="outline" onClick={() => navigate('/profile', { replace: true })}>
            <UserRound className="mr-2 h-4 w-4" />
            个人中心
          </Button>
        </div>
      </div>
    </div>
  )
}
