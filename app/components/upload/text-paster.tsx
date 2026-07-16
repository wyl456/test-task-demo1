'use client'
import { useState } from 'react'
import { FileText, Send } from 'lucide-react'
import { Button } from '@/app/components/ui/button'
import { Card, CardContent } from '@/app/components/ui/card'

interface TextPasterProps {
  onSubmit: (text: string) => Promise<void>
  disabled?: boolean
}

export function TextPaster({ onSubmit, disabled }: TextPasterProps) {
  const [text, setText] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async () => {
    if (!text.trim()) return
    setSubmitting(true)
    try {
      await onSubmit(text.trim())
    } catch {
      // Error handled by parent
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Card>
      <CardContent className="p-6 space-y-4">
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-primary" />
          <h3 className="font-medium">粘贴字幕文本</h3>
          <span className="text-xs text-muted-foreground ml-auto">稳定演示入口</span>
        </div>

        <textarea
          className="w-full min-h-[160px] p-4 rounded-md border border-input bg-background text-sm resize-y focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          placeholder="在此粘贴口播字幕文本...&#10;&#10;例如：&#10;大家好，欢迎收看今天的视频。今天我们来聊一聊人工智能在视频制作中的应用..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={disabled || submitting}
        />

        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">
            {text.length} 字
          </span>
          <Button
            onClick={handleSubmit}
            disabled={disabled || submitting || !text.trim()}
          >
            <Send className="mr-2 h-4 w-4" />
            {submitting ? '处理中...' : '提交分析'}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
