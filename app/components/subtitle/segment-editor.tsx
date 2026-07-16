'use client'
import { Button } from '@/app/components/ui/button'
import { Card, CardContent } from '@/app/components/ui/card'
import { SegmentList } from './segment-list'

interface Segment {
  id: string
  index: number
  text: string
  keywords: string[]
  topic: string | null
  pickedMaterialId: string | null
  matches?: any[]
}

interface SegmentEditorProps {
  segments: Segment[]
  onReorder?: (segments: any[]) => void
  onUpdateSegment?: (id: string, data: { text?: string; keywords?: string[] }) => void
  renderMatches?: (segmentId: string) => React.ReactNode
  onBatchMatch?: () => void
  matching?: boolean
}

export function SegmentEditor({ segments, onReorder, onUpdateSegment, renderMatches, onBatchMatch, matching }: SegmentEditorProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-medium">字幕片段</h3>
          <p className="text-xs text-muted-foreground mt-1">
            {segments.length} 个片段 · 可拖拽排序 · 点击编辑图标修改文本
          </p>
        </div>
        {onBatchMatch && (
          <Button onClick={onBatchMatch} disabled={matching} variant="outline" size="sm">
            {matching ? '匹配中...' : '智能匹配素材'}
          </Button>
        )}
      </div>

      <SegmentList
        segments={segments}
        onReorder={onReorder}
        onUpdateSegment={onUpdateSegment}
        renderMatches={renderMatches}
      />
    </div>
  )
}
