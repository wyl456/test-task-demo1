'use client'
import { useState } from 'react'
import { GripVertical, Edit2, Check, X } from 'lucide-react'
import { Card, CardContent } from '@/app/components/ui/card'
import { Badge } from '@/app/components/ui/badge'
import { Button } from '@/app/components/ui/button'

interface SegmentCardProps {
  segment: {
    id: string
    index: number
    text: string
    keywords: string[]
    topic: string | null
    pickedMaterialId: string | null
    matches?: any[]
  }
  isDragging?: boolean
  dragHandle?: React.ReactNode
  onUpdate?: (id: string, data: { text?: string; keywords?: string[] }) => void
  children?: React.ReactNode // Match candidates rendered below
}

export function SegmentCard({ segment, isDragging, dragHandle, onUpdate, children }: SegmentCardProps) {
  const [editing, setEditing] = useState(false)
  const [editText, setEditText] = useState(segment.text)

  const handleSave = () => {
    if (onUpdate && editText.trim()) {
      onUpdate(segment.id, { text: editText.trim() })
    }
    setEditing(false)
  }

  const handleCancel = () => {
    setEditText(segment.text)
    setEditing(false)
  }

  return (
    <Card className={`${isDragging ? 'opacity-50 shadow-lg' : ''}`}>
      <CardContent className="p-4 space-y-3">
        {/* Header row */}
        <div className="flex items-start gap-3">
          {dragHandle && (
            <div className="mt-1 cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground">
              {dragHandle}
            </div>
          )}

          <div className="flex-1 min-w-0">
            {editing ? (
              <div className="space-y-2">
                <textarea
                  className="w-full p-2 rounded border border-input bg-background text-sm resize-y min-h-[60px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  autoFocus
                />
                <div className="flex gap-1">
                  <Button size="sm" variant="ghost" onClick={handleSave}>
                    <Check className="h-3 w-3 mr-1" />保存
                  </Button>
                  <Button size="sm" variant="ghost" onClick={handleCancel}>
                    <X className="h-3 w-3 mr-1" />取消
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm leading-relaxed">{segment.text}</p>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 shrink-0 opacity-50 hover:opacity-100"
                    onClick={() => { setEditText(segment.text); setEditing(true) }}
                  >
                    <Edit2 className="h-3 w-3" />
                  </Button>
                </div>

                <div className="flex flex-wrap gap-1">
                  {segment.topic && (
                    <Badge variant="secondary" className="text-xs">{segment.topic}</Badge>
                  )}
                  {segment.keywords.map((kw) => (
                    <Badge key={kw} variant="outline" className="text-xs">{kw}</Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Match candidates area */}
        {children && (
          <div className="pl-8">
            {children}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
