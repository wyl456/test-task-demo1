'use client'
import { AlertCircle, CheckCircle2, Loader2, RefreshCw } from 'lucide-react'
import { Progress } from '@/app/components/ui/progress'
import { Button } from '@/app/components/ui/button'
import { Card, CardContent } from '@/app/components/ui/card'

interface TaskProgressProps {
  status: string | null
  progress: number
  error: string | null
  message: string | null
  connected: boolean
  onRetry?: () => void
}

export function TaskProgress({ status, progress, error, message, connected, onRetry }: TaskProgressProps) {
  if (!status) return null

  const statusConfig: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
    PENDING: { label: '等待处理', color: 'text-yellow-500', icon: <Loader2 className="h-4 w-4 animate-spin" /> },
    PROCESSING: { label: '处理中', color: 'text-blue-500', icon: <Loader2 className="h-4 w-4 animate-spin" /> },
    COMPLETED: { label: '处理完成', color: 'text-green-500', icon: <CheckCircle2 className="h-4 w-4" /> },
    FAILED: { label: '处理失败', color: 'text-red-500', icon: <AlertCircle className="h-4 w-4" /> },
  }

  const config = statusConfig[status] || statusConfig.PENDING

  return (
    <Card>
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className={`flex items-center gap-2 ${config.color}`}>
            {config.icon}
            <span className="font-medium text-sm">{config.label}</span>
            {status === 'PROCESSING' && connected && (
              <span className="text-xs text-muted-foreground">● 已连接</span>
            )}
            {status === 'PROCESSING' && !connected && (
              <span className="text-xs text-muted-foreground">○ 重连中...</span>
            )}
          </div>
          <span className="text-sm text-muted-foreground">{progress}%</span>
        </div>

        <Progress value={progress} className="h-2" />

        {message && (
          <p className="text-xs text-muted-foreground">{message}</p>
        )}

        {status === 'FAILED' && error && (
          <div className="rounded-md bg-destructive/10 p-3">
            <div className="flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm text-destructive font-medium">任务失败</p>
                <p className="text-xs text-destructive/80 mt-1 break-words">{error}</p>
              </div>
              {onRetry && (
                <Button variant="outline" size="sm" onClick={onRetry} className="shrink-0">
                  <RefreshCw className="mr-1 h-3 w-3" />
                  重试
                </Button>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
