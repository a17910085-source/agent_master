import { Bot, Loader2, RefreshCw, ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function LoadingScreen({ label = '正在加载权限上下文…' }: { label?: string }) {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-slate-50" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-4 text-slate-500">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
          <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
        </div>
        <div className="text-center">
          <p className="text-sm font-medium text-slate-700">辰光 Agent</p>
          <p className="mt-1 text-xs">{label}</p>
        </div>
      </div>
    </div>
  )
}

export function ContextErrorState({
  message,
  onRetry,
}: {
  message?: string | null
  onRetry?: () => void
}) {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-lg font-semibold text-slate-900">权限上下文加载失败</h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          {message || '无法获取当前用户权限，请检查网络或重新登录。'}
        </p>
        {onRetry && (
          <Button className="mt-6" onClick={onRetry}>
            <RefreshCw className="mr-2 h-4 w-4" />
            重试
          </Button>
        )}
        <div className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-400">
          <Bot className="h-4 w-4" />
          辰光 Agent 企业平台
        </div>
      </div>
    </div>
  )
}
