import { Construction } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

interface ComingSoonProps {
  title: string
  description?: string
}

/** P1 模块占位页：后端接口尚未实现，避免真实模式下调用不存在的接口。 */
export default function ComingSoon({ title, description }: ComingSoonProps) {
  return (
    <div className="p-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Construction className="h-5 w-5 text-amber-500" />
            <CardTitle>{title}</CardTitle>
          </div>
          <CardDescription>
            {description ?? '该模块属于 P1 规划，后端接口尚未实现，当前暂不提供数据。'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            待后端对话/统计/系统扩展接口上线后，此处将自动接入真实数据。
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
